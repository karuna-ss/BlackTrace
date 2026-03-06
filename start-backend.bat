@echo off
echo ========================================
echo BlackTrace HIDS Backend API Launcher
echo ========================================
echo.

echo Checking dependencies...
cd Backend

echo Installing requirements...
pip install -r requirements.txt

echo.
echo Starting Backend API on port 8000...
echo.
echo API will be available at:
echo   http://localhost:8000
echo   http://localhost:8000/docs (API Documentation)
echo.
echo Press Ctrl+C to stop the server
echo.

uvicorn app:app --host 0.0.0.0 --port 8000 --reload
