@echo off
echo ========================================
echo BlackTrace HIDS - Full System Launcher
echo ========================================
echo.

echo Starting Backend API...
start cmd /k "cd Backend && echo Installing dependencies... && pip install -r requirements.txt && echo. && echo Starting Backend on port 8000... && echo. && uvicorn app:app --host 0.0.0.0 --port 8000 --reload"

timeout /t 5 /nobreak > nul

echo Starting Frontend Server...
start cmd /k "cd Frontend && echo Starting Frontend on port 8080... && echo. && python -m http.server 8080"

timeout /t 3 /nobreak > nul

echo.
echo ========================================
echo System is now running!
echo ========================================
echo.
echo Backend API: http://localhost:8000
echo API Docs: http://localhost:8000/docs
echo Frontend: http://localhost:8080
echo Dashboard: http://localhost:8080/dashboard.html
echo.
echo Opening dashboard in browser...
start http://localhost:8080/dashboard.html

echo.
echo Press any key to exit...
pause > nul
