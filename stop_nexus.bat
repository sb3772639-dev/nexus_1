@echo off
setlocal
echo Stopping NEXUS server processes listening on port 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
  echo Terminating PID %%a
  taskkill /F /PID %%a >nul 2>nul
)
echo [OK] NEXUS stop check completed.
pause
