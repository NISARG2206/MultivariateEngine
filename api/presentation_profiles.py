import copy
import json
import os
import random

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TRIGGER_FLAG_PATH = os.path.join(PROJECT_ROOT, "trigger.flag")
TRIGGER_CONFIG_PATH = os.path.join(PROJECT_ROOT, "trigger_config.json")

ZIPCODES = [
    "380001",
    "380002",
    "380006",
    "380007",
    "380009",
    "380013",
    "380014",
    "380015",
    "380016",
    "380019",
]

ZIP_ACTIVITY_PROFILES = {
    "380001": {
        "event_weight": 1.25,
        "base_intensity": 0.86,
        "display_alerts": 18,
        "baseline_severity": "high",
        "signal_profile": "febrile_thrombocytopenia",
        "signal_label": "Fever + Platelet Drop",
        "background_probability": 0.14,
        "background_intensity": "moderate",
        "trend": [18, 20, 21, 23, 27, 24, 20],
    },
    "380002": {
        "event_weight": 1.06,
        "base_intensity": 0.63,
        "display_alerts": 13,
        "baseline_severity": "medium",
        "signal_profile": "respiratory_distress",
        "signal_label": "Respiratory Pressure",
        "background_probability": 0.08,
        "background_intensity": "moderate",
        "trend": [11, 12, 13, 15, 17, 16, 13],
    },
    "380006": {
        "event_weight": 1.1,
        "base_intensity": 0.69,
        "display_alerts": 15,
        "baseline_severity": "medium",
        "signal_profile": "leukocytosis_spike",
        "signal_label": "Immune Spike",
        "background_probability": 0.09,
        "background_intensity": "moderate",
        "trend": [12, 13, 15, 17, 18, 17, 14],
    },
    "380007": {
        "event_weight": 1.02,
        "base_intensity": 0.58,
        "display_alerts": 12,
        "baseline_severity": "medium",
        "signal_profile": "cardio_stress_cluster",
        "signal_label": "Cardio Stress Cluster",
        "background_probability": 0.07,
        "background_intensity": "moderate",
        "trend": [10, 11, 12, 13, 15, 14, 11],
    },
    "380009": {
        "event_weight": 0.98,
        "base_intensity": 0.54,
        "display_alerts": 11,
        "baseline_severity": "medium",
        "signal_profile": "respiratory_distress",
        "signal_label": "Respiratory Pressure",
        "background_probability": 0.06,
        "background_intensity": "moderate",
        "trend": [9, 10, 11, 13, 14, 13, 10],
    },
    "380013": {
        "event_weight": 0.95,
        "base_intensity": 0.49,
        "display_alerts": 10,
        "baseline_severity": "low",
        "signal_profile": "cardio_stress_cluster",
        "signal_label": "Heart Rate Escalation",
        "background_probability": 0.05,
        "background_intensity": "moderate",
        "trend": [8, 9, 10, 11, 13, 12, 9],
    },
    "380014": {
        "event_weight": 0.93,
        "base_intensity": 0.46,
        "display_alerts": 9,
        "baseline_severity": "low",
        "signal_profile": "leukocytosis_spike",
        "signal_label": "Immune Spike",
        "background_probability": 0.05,
        "background_intensity": "moderate",
        "trend": [8, 8, 9, 10, 12, 11, 8],
    },
    "380015": {
        "event_weight": 1.04,
        "base_intensity": 0.61,
        "display_alerts": 12,
        "baseline_severity": "medium",
        "signal_profile": "febrile_thrombocytopenia",
        "signal_label": "Fever + Platelet Drop",
        "background_probability": 0.08,
        "background_intensity": "moderate",
        "trend": [10, 11, 13, 15, 16, 15, 12],
    },
    "380016": {
        "event_weight": 1.14,
        "base_intensity": 0.72,
        "display_alerts": 16,
        "baseline_severity": "high",
        "signal_profile": "hemorrhagic_signal",
        "signal_label": "Platelet Suppression",
        "background_probability": 0.1,
        "background_intensity": "high",
        "trend": [13, 14, 16, 18, 20, 18, 15],
    },
    "380019": {
        "event_weight": 1.0,
        "base_intensity": 0.57,
        "display_alerts": 11,
        "baseline_severity": "medium",
        "signal_profile": "cardio_stress_cluster",
        "signal_label": "Cardio Stress Cluster",
        "background_probability": 0.06,
        "background_intensity": "moderate",
        "trend": [9, 10, 11, 12, 14, 13, 10],
    },
}

INTENSITY_LIBRARY = {
    "moderate": {
        "label": "Moderate",
        "multiplier": 0.78,
        "probability": 0.26,
        "score_bias": 0.08,
    },
    "high": {
        "label": "High",
        "multiplier": 1.0,
        "probability": 0.44,
        "score_bias": 0.16,
    },
    "critical": {
        "label": "Critical",
        "multiplier": 1.24,
        "probability": 0.62,
        "score_bias": 0.24,
    },
}

ANOMALY_LIBRARY = {
    "febrile_thrombocytopenia": {
        "label": "Fever + Platelet Drop",
        "description": "Elevated temperature with falling platelets and rising WBC.",
        "effects": {
            "heart_rate": (16.0, 4.0),
            "respiratory_rate": (3.0, 0.9),
            "platelet_count": (-125.0, 18.0),
            "temperature": (2.4, 0.5),
            "white_blood_cells": (3.2, 0.7),
        },
    },
    "respiratory_distress": {
        "label": "Respiratory Distress",
        "description": "Rising respiratory rate with mild fever and tachycardia.",
        "effects": {
            "heart_rate": (18.0, 4.0),
            "respiratory_rate": (8.5, 1.8),
            "platelet_count": (-30.0, 12.0),
            "temperature": (1.2, 0.4),
            "white_blood_cells": (1.6, 0.5),
        },
    },
    "leukocytosis_spike": {
        "label": "Leukocytosis Spike",
        "description": "White blood cell surge with moderate systemic stress.",
        "effects": {
            "heart_rate": (10.0, 3.0),
            "respiratory_rate": (2.8, 0.9),
            "platelet_count": (-18.0, 10.0),
            "temperature": (1.0, 0.35),
            "white_blood_cells": (6.1, 1.1),
        },
    },
    "cardio_stress_cluster": {
        "label": "Cardio Stress Cluster",
        "description": "Tachycardia and elevated respiratory load without severe fever.",
        "effects": {
            "heart_rate": (28.0, 5.5),
            "respiratory_rate": (5.2, 1.4),
            "platelet_count": (-14.0, 8.0),
            "temperature": (0.6, 0.25),
            "white_blood_cells": (0.9, 0.4),
        },
    },
    "hemorrhagic_signal": {
        "label": "Hemorrhagic Signal",
        "description": "Aggressive platelet suppression with fever and cardio stress.",
        "effects": {
            "heart_rate": (22.0, 4.8),
            "respiratory_rate": (4.4, 1.2),
            "platelet_count": (-165.0, 22.0),
            "temperature": (2.1, 0.55),
            "white_blood_cells": (2.4, 0.8),
        },
    },
}

DEFAULT_TRIGGER_CONFIG = {
    "active": False,
    "zipcode": "380001",
    "anomaly_type": "febrile_thrombocytopenia",
    "intensity": "high",
}


def clamp(value, lower, upper):
    return max(lower, min(upper, value))


def _validate_trigger_config(config):
    merged = copy.deepcopy(DEFAULT_TRIGGER_CONFIG)
    if isinstance(config, dict):
        merged.update(config)

    merged["active"] = bool(merged.get("active"))
    if merged.get("zipcode") not in ZIPCODES:
        merged["zipcode"] = DEFAULT_TRIGGER_CONFIG["zipcode"]
    if merged.get("anomaly_type") not in ANOMALY_LIBRARY:
        merged["anomaly_type"] = DEFAULT_TRIGGER_CONFIG["anomaly_type"]
    if merged.get("intensity") not in INTENSITY_LIBRARY:
        merged["intensity"] = DEFAULT_TRIGGER_CONFIG["intensity"]
    return merged


def read_trigger_config():
    config = copy.deepcopy(DEFAULT_TRIGGER_CONFIG)
    if os.path.exists(TRIGGER_CONFIG_PATH):
        try:
            with open(TRIGGER_CONFIG_PATH, "r", encoding="utf-8") as handle:
                raw = json.load(handle)
            if isinstance(raw, dict):
                config.update(raw)
        except Exception:
            pass

    if os.path.exists(TRIGGER_FLAG_PATH):
        config["active"] = True

    return _validate_trigger_config(config)


def write_trigger_config(config):
    validated = _validate_trigger_config(config)
    with open(TRIGGER_CONFIG_PATH, "w", encoding="utf-8") as handle:
        json.dump(validated, handle, indent=2)

    if validated["active"]:
        with open(TRIGGER_FLAG_PATH, "w", encoding="utf-8") as handle:
            handle.write("active")
    else:
        clear_trigger_config(remove_config=False)

    return validated


def clear_trigger_config(remove_config=True):
    if os.path.exists(TRIGGER_FLAG_PATH):
        os.remove(TRIGGER_FLAG_PATH)
    if remove_config and os.path.exists(TRIGGER_CONFIG_PATH):
        os.remove(TRIGGER_CONFIG_PATH)
    return copy.deepcopy(DEFAULT_TRIGGER_CONFIG)


def get_available_anomalies():
    return [
        {
            "value": key,
            "label": config["label"],
            "description": config["description"],
        }
        for key, config in ANOMALY_LIBRARY.items()
    ]


def get_available_intensities():
    return [
        {
            "value": key,
            "label": config["label"],
            "probability": config["probability"],
        }
        for key, config in INTENSITY_LIBRARY.items()
    ]


def get_zip_selection_weights():
    return [ZIP_ACTIVITY_PROFILES[zipcode]["event_weight"] for zipcode in ZIPCODES]


def get_signal_label(signal_key):
    profile = ANOMALY_LIBRARY.get(signal_key, {})
    return profile.get("label", "Multivariate Drift")


def apply_signal_profile(vitals, anomaly_type, intensity):
    signal_key = anomaly_type if anomaly_type in ANOMALY_LIBRARY else DEFAULT_TRIGGER_CONFIG["anomaly_type"]
    intensity_key = intensity if intensity in INTENSITY_LIBRARY else DEFAULT_TRIGGER_CONFIG["intensity"]

    profile = ANOMALY_LIBRARY[signal_key]
    multiplier = INTENSITY_LIBRARY[intensity_key]["multiplier"]
    adjusted = dict(vitals)

    for field, (delta, spread) in profile["effects"].items():
        base_value = float(adjusted.get(field, 0.0))
        adjusted[field] = round(base_value + random.gauss(delta * multiplier, max(0.2, spread * multiplier)), 1)

    adjusted["heart_rate"] = clamp(adjusted["heart_rate"], 45.0, 180.0)
    adjusted["respiratory_rate"] = clamp(adjusted["respiratory_rate"], 8.0, 40.0)
    adjusted["platelet_count"] = clamp(adjusted["platelet_count"], 35.0, 420.0)
    adjusted["temperature"] = clamp(adjusted["temperature"], 96.4, 105.6)
    adjusted["white_blood_cells"] = clamp(adjusted["white_blood_cells"], 2.0, 24.0)
    return adjusted
