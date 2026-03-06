@echo off
echo ========================================
echo BlackTrace HIDS - Backend Data Tester
echo ========================================
echo.
echo This script sends test data to the backend
echo to simulate intrusion detection events.
echo.
echo Make sure the backend is running on port 8000!
echo.
pause

:loop
echo.
echo Sending test data...

REM Generate random values for realistic data
set /a packet_per_sec=%RANDOM% %% 300 + 50
set /a syn_ratio=%RANDOM% %% 100
set /a avg_size=%RANDOM% %% 1000 + 200
set /a unique_ips=%RANDOM% %% 50 + 5
set /a unique_ports=%RANDOM% %% 30 + 3
set /a ip_last=%RANDOM% %% 255

REM Convert syn_ratio to decimal (0.0 to 1.0)
set syn_ratio_decimal=0.%syn_ratio%

curl -X POST http://localhost:8000/inference ^
  -H "Content-Type: application/json" ^
  -d "{\"packet_per_sec\":%packet_per_sec%,\"syn_ratio\":%syn_ratio_decimal%,\"avg_size\":%avg_size%,\"unique_ips\":%unique_ips%,\"unique_ports\":%unique_ports%,\"potential_attacker\":\"192.168.1.%ip_last%\"}"

echo.
echo Data sent! Check the dashboard for updates.
echo.
timeout /t 3 /nobreak > nul

goto loop
