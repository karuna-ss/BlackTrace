@echo off
echo ========================================
echo BlackTrace HIDS - Demo Launcher
echo ========================================
echo.
echo Starting Frontend Server...
echo.

cd Frontend
start cmd /k "python -m http.server 3000"

timeout /t 3 /nobreak > nul

echo Opening Dashboard in browser...
start http://localhost:3000/dashboard.html

echo.
echo ========================================
echo Dashboard is now running!
echo ========================================
echo.
echo Dashboard: http://localhost:3000/dashboard.html
echo Test Page: http://localhost:3000/test-dashboard.html
echo.
echo Press any key to exit...
pause > nul
