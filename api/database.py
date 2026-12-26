import sqlite3
import json
import logging
from datetime import datetime, timedelta
import os

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

DB_PATH = "clinical_data.db"

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    logger.info("Initializing SQLite Database...")
    conn = get_db_connection()
    c = conn.cursor()

    # Vitals table for raw incoming synthetic data
    c.execute('''
        CREATE TABLE IF NOT EXISTS clinical_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            zipcode TEXT,
            heart_rate REAL,
            respiratory_rate REAL,
            platelet_count REAL,
            temperature REAL,
            white_blood_cells REAL
        )
    ''')

    # Anomalies table populated by ML engine
    c.execute('''
        CREATE TABLE IF NOT EXISTS anomalies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            event_id INTEGER,
            zipcode TEXT,
            severity TEXT,
            confidence REAL,
            features_json TEXT, -- Serialized dict of the exact variables that drifted
            FOREIGN KEY(event_id) REFERENCES clinical_events(id)
        )
    ''')
    
    # Indexes for fast querying
    c.execute('CREATE INDEX IF NOT EXISTS idx_events_zip ON clinical_events(zipcode)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_events_time ON clinical_events(timestamp)')
    c.execute('CREATE INDEX IF NOT EXISTS idx_anomalies_time ON anomalies(timestamp)')

    conn.commit()
    conn.close()
    logger.info("Database initialized successfully.")

if __name__ == "__main__":
    init_db()
