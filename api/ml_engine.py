import time
import json
import logging
import math
from statistics import mean, pstdev
from database import get_db_connection

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(message)s', datefmt='%Y-%m-%d %H:%M:%S')
logger = logging.getLogger(__name__)

# Features used for Anomaly Detection
FEATURES = ['heart_rate', 'respiratory_rate', 'platelet_count', 'temperature', 'white_blood_cells']
TRAINING_WINDOW_SECONDS = 300 # 5 minutes of historical baseline
SCORING_INTERVAL_SECONDS = 5

MIN_BASELINE_ROWS = 200
MIN_STDDEV = 1e-6

class MultivariateEngine:
    def __init__(self):
        self.is_trained = False
        self.last_scored_id = 0
        self.baseline_mean = {f: 0.0 for f in FEATURES}
        self.baseline_std = {f: 1.0 for f in FEATURES}

    def load_training_data(self):
        """Loads recent historical data to establish 'normal' baseline"""
        with get_db_connection() as conn:
            c = conn.cursor()
            c.execute(
                f"""
                SELECT {", ".join(FEATURES)}
                FROM clinical_events
                WHERE timestamp >= datetime('now', '-{TRAINING_WINDOW_SECONDS} seconds')
                ORDER BY id DESC
                """
            )
            rows = c.fetchall()

        # rows are sqlite3.Row or tuples depending on connection settings
        data = {f: [] for f in FEATURES}
        for r in rows:
            for i, f in enumerate(FEATURES):
                try:
                    data[f].append(float(r[i]))
                except Exception:
                    # skip bad/missing values
                    pass
        return data

    def retrain_model(self):
        """Re-establishes a multivariate baseline from the latest window."""
        logger.info("Fetching baseline data for multivariate baseline...")
        data = self.load_training_data()

        baseline_rows = min((len(v) for v in data.values()), default=0)
        if baseline_rows < MIN_BASELINE_ROWS:
            logger.warning(f"Insufficient data for baseline ({baseline_rows} rows). Waiting for stream...")
            return False

        for f in FEATURES:
            vals = data[f]
            if not vals:
                continue
            m = mean(vals)
            s = pstdev(vals) if len(vals) > 1 else 0.0
            self.baseline_mean[f] = float(m)
            self.baseline_std[f] = float(max(s, MIN_STDDEV))

        self.is_trained = True
        logger.info("✅ Baseline Established. Engine is running.")
        return True

    def _score_event(self, event: dict) -> tuple[float, dict]:
        """
        Returns (score, per_feature_z).
        score is a combined multivariate z-score in [0, +inf).
        """
        z = {}
        for f in FEATURES:
            x = float(event.get(f, 0.0))
            m = self.baseline_mean.get(f, 0.0)
            s = self.baseline_std.get(f, 1.0)
            z[f] = abs((x - m) / s) if s else 0.0

        # Combine: RMS of z-scores (robust enough for demo, purely stdlib)
        score = math.sqrt(sum(v * v for v in z.values()) / max(len(z), 1))
        return float(score), z

    def _severity_from_score(self, score: float) -> tuple[str, float]:
        """
        Map multivariate z-score to (severity, confidence).
        Confidence is normalized to [0,1] for frontend display.
        """
        # Typical RMS z around ~1-2 for normal; >3 starts looking anomalous.
        if score >= 5.0:
            return "CRITICAL", 0.98
        if score >= 3.5:
            return "HIGH", 0.88
        if score >= 2.8:
            return "MEDIUM", 0.78
        return "", 0.0

    def score_incoming_batch(self):
        """Scores new, unseen streaming data and flags anomalies"""
        if not self.is_trained:
            logger.warning("Engine not trained. Cannot score batch.")
            return

        with get_db_connection() as conn:
            c = conn.cursor()
            c.execute(
                f"""
                SELECT id, zipcode, {", ".join(FEATURES)}
                FROM clinical_events
                WHERE id > ?
                ORDER BY id ASC
                """,
                (self.last_scored_id,),
            )
            rows = c.fetchall()

            if not rows:
                return

            flagged = 0
            last_id = self.last_scored_id
            for r in rows:
                event_id = int(r[0])
                zipcode = r[1]
                event = {FEATURES[i]: float(r[2 + i]) for i in range(len(FEATURES))}
                score, z = self._score_event(event)
                severity, confidence = self._severity_from_score(score)

                if severity:
                    flagged += 1
                    features_snapshot = {**event, "z_score_rms": round(score, 3), "z": {k: round(v, 3) for k, v in z.items()}}
                    c.execute(
                        """
                        INSERT INTO anomalies
                        (event_id, zipcode, severity, confidence, features_json)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        (event_id, zipcode, severity, float(confidence), json.dumps(features_snapshot)),
                    )

                last_id = event_id

            if flagged:
                conn.commit()
                logger.warning(f"⚠️ MULTIVARIATE FLAG: {flagged} anomalies detected in batch.")

            self.last_scored_id = last_id

    def run(self):
        """The main execution loop for the ML backend"""
        logger.info("Initializing Multivariate Engine...")
        
        # Initial training loop
        while not self.is_trained:
            self.retrain_model()
            if not self.is_trained:
                time.sleep(5)
                
        # Real-time scoring loop
        counter = 0
        try:
            while True:
                # Score new data every few seconds
                time.sleep(SCORING_INTERVAL_SECONDS)
                self.score_incoming_batch()
                
                # Periodically slide the baseline window forward
                counter += 1
                if counter % 12 == 0: # Every ~60 seconds
                   logger.info("Sliding Time-Series Window forward. Re-establishing baseline.")
                   self.retrain_model()
                   
        except KeyboardInterrupt:
            logger.info("Engine halted by operator.")

if __name__ == "__main__":
    engine = MultivariateEngine()
    engine.run()
