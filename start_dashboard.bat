@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo  Bio-Surveillance Engine Launcher
echo ========================================
echo.

set "ROOT=%CD%"
set "PYTHON="
set "API_URL=http://127.0.0.1:8000"
set "DASHBOARD_URL=http://127.0.0.1:8080"
set "LOGIN_URL=%DASHBOARD_URL%/login.html?demo=researcher"

if exist "%ROOT%\venv\Scripts\python.exe" (
    set "PYTHON=%ROOT%\venv\Scripts\python.exe"
) else (
    where python >nul 2>nul
    if errorlevel 1 (
        echo ERROR: Python was not found and no local venv exists.
        echo Install Python or create venv\Scripts\python.exe first.
        pause
        exit /b 1
    )
    set "PYTHON=python"
)

echo Using Python: %PYTHON%

if exist "%ROOT%\trigger.flag" del /q "%ROOT%\trigger.flag"

if exist "%ROOT%\nhaes" (
    echo NHANES-style dataset folder detected: %ROOT%\nhaes
) else (
    echo WARNING: nhaes folder not found. Streamer will fall back to synthetic-only baseline.
)

echo.
echo [1/5] Installing Python dependencies...
"%PYTHON%" -m pip install -r requirements.txt
if errorlevel 1 (
    echo ERROR: Failed to install dependencies.
    pause
    exit /b 1
)

echo.
echo [2/5] Initializing SQLite schema...
"%PYTHON%" api\database.py
if errorlevel 1 (
    echo ERROR: Failed to initialize the database.
    pause
    exit /b 1
)

echo.
echo [3/5] Starting API server on %API_URL%
start "Bio-Surveillance API Server" /D "%ROOT%" "%PYTHON%" api\main.py

echo Waiting for API server...
timeout /t 4 /nobreak >nul

echo.
echo [4/5] Starting synthetic stream and ML engine
start "Bio-Surveillance Streamer" /D "%ROOT%" "%PYTHON%" api\streamer.py
start "Bio-Surveillance ML Engine" /D "%ROOT%" "%PYTHON%" api\ml_engine.py

echo.
echo [5/5] Starting dashboard on %DASHBOARD_URL%
start "Bio-Surveillance Dashboard Server" /D "%ROOT%\dashboard" "%PYTHON%" -m http.server 8080

echo Waiting for dashboard...
timeout /t 3 /nobreak >nul

echo.
echo Opening login page...
start "" "%LOGIN_URL%"

echo.
echo ========================================
echo  Demo stack is running
echo ========================================
echo.
echo Dashboard: %DASHBOARD_URL%
echo Backend view: %DASHBOARD_URL%/backend.html
echo API: %API_URL%
echo Dataset folder: %ROOT%\nhaes
echo.
echo Use researcher/demo or master/master for Level 2 access.
echo Close the opened command windows to stop the services.
echo.
pause
