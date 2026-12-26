#!/bin/bash

echo "Starting Bio-Surveillance Dashboard..."
echo ""

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python 3 is not installed"
    echo "Please install Python 3.7+ from https://www.python.org/"
    exit 1
fi

echo "Step 1: Installing Python dependencies..."
pip3 install -r requirements.txt

echo ""
echo "Step 2: Initializing database schema (safe to re-run)..."
python3 api/database.py

echo ""
echo "Step 3: Starting API Server..."
python3 api/main.py &
API_PID=$!

echo "Waiting for API server to start..."
sleep 3

echo ""
echo "Step 4: Starting Synthetic Streamer + ML Engine (presentation pipeline)..."
python3 api/streamer.py &
STREAMER_PID=$!
python3 api/ml_engine.py &
ML_PID=$!

echo ""
echo "Step 5: Starting Dashboard..."
echo ""
echo "Dashboard will be available at http://localhost:8080"
echo "API Server is running at http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop all processes"
echo ""

cd dashboard
python3 -m http.server 8080

# Cleanup on exit
trap "kill $API_PID $STREAMER_PID $ML_PID" EXIT
