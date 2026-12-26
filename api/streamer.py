import csv
import logging
import os
import random
import time

from database import get_db_connection
from presentation_profiles import (
    INTENSITY_LIBRARY,
    ZIP_ACTIVITY_PROFILES,
    ZIPCODES,
    apply_signal_profile,
    get_signal_label,
    get_zip_selection_weights,
    read_trigger_config,
)

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(message)s', datefmt='%Y-%m-%d %H:%M:%S')
logger = logging.getLogger(__name__)

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NHAES_DIR = os.path.join(PROJECT_ROOT, "nhaes")
EXAMINATION_FILE = os.path.join(NHAES_DIR, "examination.csv")
LABS_FILE = os.path.join(NHAES_DIR, "labs.csv")


def safe_float(value):
    try:
        if value is None or value == "":
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


class SyntheticStreamer:
    def __init__(self):
        self.seed_profiles = self.load_nhaes_seed_profiles()
        self.current_injection = read_trigger_config()
        self.last_injection_signature = None
        self.zip_weights = get_zip_selection_weights()

    def load_nhaes_seed_profiles(self):
        """Load NHANES-style baseline profiles from the local nhaes folder if available."""
        if not (os.path.exists(EXAMINATION_FILE) and os.path.exists(LABS_FILE)):
            logger.warning("NHANES-style seed files not found in %s. Falling back to synthetic baseline.", NHAES_DIR)
            return []

        labs_by_seqn = {}
        with open(LABS_FILE, newline="", encoding="utf-8-sig") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                seqn = row.get("SEQN")
                if not seqn:
                    continue

                platelet_count = safe_float(row.get("LBXPLTSI"))
                white_blood_cells = safe_float(row.get("LBXWBCSI"))
                if platelet_count is None or white_blood_cells is None:
                    continue

                labs_by_seqn[seqn] = {
                    "platelet_count": platelet_count,
                    "white_blood_cells": white_blood_cells,
                }

        profiles = []
        with open(EXAMINATION_FILE, newline="", encoding="utf-8-sig") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                seqn = row.get("SEQN")
                if not seqn or seqn not in labs_by_seqn:
                    continue

                heart_rate = safe_float(row.get("BPXPLS"))
                if heart_rate is None:
                    continue

                respiratory_rate = max(12.0, min(22.0, round((heart_rate / 5.0) + random.uniform(0.5, 2.5), 1)))
                temperature = round(random.gauss(98.5, 0.45), 1)

                profiles.append(
                    {
                        "heart_rate": heart_rate,
                        "respiratory_rate": respiratory_rate,
                        "platelet_count": labs_by_seqn[seqn]["platelet_count"],
                        "temperature": temperature,
                        "white_blood_cells": labs_by_seqn[seqn]["white_blood_cells"],
                    }
                )

        logger.info(
            "Loaded %s NHANES-style baseline profiles from %s and %s.",
            len(profiles),
            os.path.basename(EXAMINATION_FILE),
            os.path.basename(LABS_FILE),
        )
        return profiles

    def refresh_injection_state(self):
        """Pick up presentation-console changes without restarting the streamer."""
        self.current_injection = read_trigger_config()
        signature = (
            self.current_injection["active"],
            self.current_injection["zipcode"],
            self.current_injection["anomaly_type"],
            self.current_injection["intensity"],
        )
        if signature == self.last_injection_signature:
            return

        self.last_injection_signature = signature
        if self.current_injection["active"]:
            logger.warning(
                "PRESENTATION INJECTION ACTIVE: %s in %s at %s intensity",
                get_signal_label(self.current_injection["anomaly_type"]),
                self.current_injection["zipcode"],
                self.current_injection["intensity"],
            )
        else:
            logger.info("Presentation injection cleared. Streaming baseline and ambient demo activity.")

    def generate_baseline_vitals(self, zipcode):
        """Generate baseline vitals and apply a light zipcode-specific signature."""
        if self.seed_profiles:
            profile = random.choice(self.seed_profiles)
            vitals = {
                "heart_rate": max(48.0, round(random.gauss(profile["heart_rate"], 4.0), 1)),
                "respiratory_rate": max(10.0, round(random.gauss(profile["respiratory_rate"], 1.4), 1)),
                "platelet_count": max(90.0, round(random.gauss(profile["platelet_count"], 18.0), 1)),
                "temperature": round(random.gauss(profile["temperature"], 0.35), 1),
                "white_blood_cells": max(2.5, round(random.gauss(profile["white_blood_cells"], 0.55), 1)),
            }
        else:
            vitals = {
                "heart_rate": round(random.gauss(75, 10), 1),
                "respiratory_rate": round(random.gauss(16, 2), 1),
                "platelet_count": round(random.gauss(300, 50), 1),
                "temperature": round(random.gauss(98.6, 0.4), 1),
                "white_blood_cells": round(random.gauss(7.0, 1.5), 1),
            }

        profile = ZIP_ACTIVITY_PROFILES.get(zipcode, {})
        vitals["heart_rate"] = round(vitals["heart_rate"] + random.uniform(-3.0, 3.0), 1)
        vitals["respiratory_rate"] = round(vitals["respiratory_rate"] + random.uniform(-1.0, 1.0), 1)
        vitals["temperature"] = round(vitals["temperature"] + (profile.get("base_intensity", 0.5) - 0.5) * 0.3, 1)
        return vitals

    def maybe_apply_background_signal(self, zipcode, vitals):
        """Keep the demo visually alive across multiple zipcodes even before a manual injection."""
        profile = ZIP_ACTIVITY_PROFILES.get(zipcode, {})
        probability = profile.get("background_probability", 0.0)
        if random.random() >= probability:
            return vitals, "baseline"

        signal_key = profile.get("signal_profile", "febrile_thrombocytopenia")
        intensity = profile.get("background_intensity", "moderate")
        return apply_signal_profile(vitals, signal_key, intensity), signal_key

    def maybe_apply_manual_injection(self, zipcode, vitals):
        if not self.current_injection.get("active"):
            return vitals, None
        if zipcode != self.current_injection.get("zipcode"):
            return vitals, None

        intensity_key = self.current_injection.get("intensity", "high")
        probability = INTENSITY_LIBRARY.get(intensity_key, INTENSITY_LIBRARY["high"])["probability"]
        if random.random() >= probability:
            return vitals, None

        signal_key = self.current_injection.get("anomaly_type", "febrile_thrombocytopenia")
        return apply_signal_profile(vitals, signal_key, intensity_key), signal_key

    def emit_event(self):
        """Generate and store a single synthetic event."""
        zipcode = random.choices(ZIPCODES, weights=self.zip_weights, k=1)[0]
        vitals = self.generate_baseline_vitals(zipcode)

        vitals, signal_profile = self.maybe_apply_background_signal(zipcode, vitals)
        vitals, injected_profile = self.maybe_apply_manual_injection(zipcode, vitals)
        if injected_profile:
            signal_profile = injected_profile

        with get_db_connection() as conn:
            c = conn.cursor()
            c.execute(
                '''
                INSERT INTO clinical_events
                (zipcode, heart_rate, respiratory_rate, platelet_count, temperature, white_blood_cells)
                VALUES (?, ?, ?, ?, ?, ?)
                ''',
                (
                    zipcode,
                    vitals["heart_rate"],
                    vitals["respiratory_rate"],
                    vitals["platelet_count"],
                    vitals["temperature"],
                    vitals["white_blood_cells"],
                ),
            )
            conn.commit()

        if random.random() < 0.04:
            logger.info(
                "Ingested %s event for %s [Temp: %.1fF, RR: %.1f, Plt: %.0fk/uL, WBC: %.1f]",
                signal_profile,
                zipcode,
                vitals["temperature"],
                vitals["respiratory_rate"],
                vitals["platelet_count"],
                vitals["white_blood_cells"],
            )

    def run_stream(self, records_per_second=10):
        """Run the continuous ingestion loop."""
        source_note = "NHANES-style local CSV baseline" if self.seed_profiles else "synthetic Gaussian baseline"
        logger.info("Starting clinical stream at %s msg/sec using %s.", records_per_second, source_note)
        sleep_time = 1.0 / records_per_second

        try:
            while True:
                self.refresh_injection_state()
                self.emit_event()
                time.sleep(sleep_time)
        except KeyboardInterrupt:
            logger.info("Stream stopped by user.")


if __name__ == "__main__":
    streamer = SyntheticStreamer()
    streamer.run_stream(records_per_second=20)
