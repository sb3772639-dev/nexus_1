@echo off
setlocal
echo Checking NEXUS health endpoint at http://localhost:3000/api/health ...
curl -s http://localhost:3000/api/health
echo.
echo Running automated verification suite...
call npm test
pause
