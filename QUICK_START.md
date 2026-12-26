# Quick Start Guide

## 🚀 Fastest Way to Run

### Windows:
**Double-click `start_dashboard.bat`**

This will:
1. ✅ Install dependencies
2. ✅ Start API server (port 8000)
3. ✅ Start dashboard server (port 8080)
4. ✅ Open browser automatically

---

## 📋 Manual Steps (if script doesn't work)

### Terminal 1 - Start API Server:
```bash
python api/main.py
```
You should see: `Uvicorn running on http://0.0.0.0:8000`

### (Optional) Terminal 2 - Start Presentation Pipeline:
In two separate terminals:
```bash
python api/streamer.py
python api/ml_engine.py
```

### Terminal 2 - Start Dashboard Server:
```bash
cd dashboard
python -m http.server 8080
```
You should see: `Serving HTTP on 0.0.0.0 port 8080`

### Open Browser:
Go to: **http://localhost:8080**

---

## 🔍 Troubleshooting

### "Python not found"
- Install Python from https://www.python.org/
- Make sure to check "Add Python to PATH" during installation

### "Port already in use"
- Close other applications using ports 8000 or 8080
- Or change ports in the scripts

### Dashboard shows "Error fetching heatmap data"
- Make sure the API server (Terminal 1) is running
- Check that http://localhost:8000/api/v1/heatmap works in browser

### Map doesn't load
- Check browser console (F12) for errors
- Make sure you're accessing via http://localhost:8080 (not file://)

---

## ✅ What You Should See

1. **Map View**: Interactive map with colored markers (green/yellow/orange/red)
2. **Sidebar**: Statistics cards, filters, and alerts list
3. **Time Controls**: Buttons to switch between real-time, 24h, 7d, 30d views
4. **Click Markers**: Click any zipcode marker to see details

---

## 🛑 To Stop

Close the terminal windows running the servers, or press `Ctrl+C` in each terminal.
