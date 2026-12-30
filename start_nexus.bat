@echo off
setlocal
title NEXUS Server
echo ===================================================
echo  NEXUS — Starting Local Platform on Port 3000
echo ===================================================
if not exist "data" mkdir data
start "" http://localhost:3000
npm run dev
