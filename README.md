# Real-Time Multivariate Bio-Surveillance Engine

A real-time anomaly detection system and web dashboard for tracking public health data and epidemiological signals across zipcodes.

## Features

- Interactive map with dynamic heatmap overlays and zipcode markers.
- Real-time clinical data streaming with statistical anomaly detection.
- Multi-tiered role-based access control (Public Health Officer vs Analyst view).
- Outbreak simulation sandbox to test alert triggers under different surge scenarios.
- Analytics and system status dashboard pages.

## Project Structure

```
.
├── api/                        # Backend FastAPI service and ML pipeline
│   ├── database.py             # SQLite database setup and schema
│   ├── main.py                 # FastAPI application and endpoints
│   ├── ml_engine.py            # Anomaly detection engine
│   ├── mock.py                 # Mock fallback endpoints
│   ├── presentation_profiles.py# Outbreak profiles and zipcode config
│   └── streamer.py             # Clinical event data streamer
├── dashboard/                  # Frontend web dashboard (HTML, CSS, JS, Leaflet)
│   ├── analytics.html          # Statistical charts
│   ├── backend.html            # Backend status and diagnostics
│   ├── diagnostics.html        # System telemetry
│   ├── index.html              # Map dashboard
│   ├── login.html              # User authentication page
│   ├── signup.html             # Account registration page
│   ├── forgot-password.html    # Password reset page
│   └── src/
│       ├── api.js              # API client and auth token management
│       ├── main.js             # Dashboard application script
│       ├── map.js              # Leaflet map renderer
│       ├── components/         # UI components
│       └── styles/             # CSS stylesheets
├── nhaes/                      # Baseline CDC reference datasets
├── QUICK_START.md              # Quick start reference
├── README.md                   # Project documentation
├── requirements.txt            # Python dependencies
├── start_dashboard.bat         # Windows launcher script
└── start_dashboard.sh          # Linux/macOS launcher script
```

## Quick Start

### Requirements
- Python 3.8 or higher

### Option 1: Automated Script

#### Windows
Run in command prompt or double-click:
```cmd
start_dashboard.bat
```

#### Linux / macOS
Make the script executable and run:
```bash
chmod +x start_dashboard.sh
./start_dashboard.sh
```

This installs dependencies, sets up the database, starts the API backend on port 8000, runs the data streamer and ML engine, and serves the frontend on port 8080.

---

### Option 2: Manual Setup

1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

2. Initialize the database:
   ```bash
   python api/database.py
   ```

3. Run the FastAPI server:
   ```bash
   python api/main.py
   ```

4. Run the data streamer and anomaly detector in separate terminal windows:
   ```bash
   python api/streamer.py
   python api/ml_engine.py
   ```

5. Serve the dashboard:
   ```bash
   cd dashboard
   python -m http.server 8080
   ```

Open `http://localhost:8080` in your web browser.

## Demo Credentials

| Role Level | Email / Username | Password | Notes |
|---|---|---|---|
| Level 1 (Public Health Officer) | `official` or `jainishpatel565@gmail.com` | `official` / `123456789jainish` | Macro heatmap, aggregated alerts list, regional stats |
| Level 2 (Surveillance Analyst) | `master@master.com` or `researcher` | `123456789jainish` / `demo` | Detailed time-series and drift analysis |

## API Endpoints

Interactive documentation is available at `http://localhost:8000/docs` when the backend server is running.

- `POST /api/auth/login`: Authenticates user and returns session state.
- `POST /api/auth/signup`: Registers a new user account.
- `GET /api/v1/heatmap`: Returns GeoJSON hotspot intensities by zipcode.
- `GET /api/v1/alerts`: Fetches real-time alert logs.
- `GET /api/v1/zipcode/{zip}/timeseries`: Detailed time-series vital trends and anomaly history.
- `POST /api/admin/outbreak`: Triggers synthetic outbreak simulation.
- `POST /api/admin/outbreak/clear`: Clears active outbreak simulation.

## License

Distributed under the MIT License. See `LICENSE` for details.

