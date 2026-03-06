@echo off
echo ========================================
echo BlackTrace HIDS Dashboard Launcher
echo ========================================
echo.

echo Starting Frontend Server on port 3000...
echo.
echo Dashboard will be available at:
echo   http://localhost:3000/dashboard.html
echo.
echo Press Ctrl+C to stop the server
echo.

cd Frontend
python -m http.server 3000
