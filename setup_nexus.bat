@echo off
setlocal
title NEXUS Setup
echo ===================================================
echo  NEXUS — Next Generation Intelligence (Setup)
echo ===================================================
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 22+ is required. Download from https://nodejs.org/
  exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo [OK] Detected Node.js %NODE_VER%
if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo [OK] Created .env from .env.example
)
if not exist "data" mkdir data
echo [INFO] Installing dependencies...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install failed.
  exit /b 1
)
echo [INFO] Building frontend bundle...
call npm run build
if errorlevel 1 (
  echo [ERROR] Build failed.
  exit /b 1
)
echo [OK] Setup complete. Run start_nexus.bat to launch NEXUS.
pause
