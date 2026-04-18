@echo off
title UV-Tracker Server
color 0A
echo ========================================
echo    UV-TRACKER - START SERVER
echo ========================================
echo.

cd /d "%~dp0backend"

echo [1/3] Checking Node.js...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found. Please install from nodejs.org
    pause
    exit /b
)
echo [OK] Node.js found

echo [2/3] Starting server...
echo.
echo ========================================
echo    SERVER IS RUNNING
echo    Press Ctrl+C to stop
echo ========================================
echo.

node server.js

echo.
echo ========================================
echo    SERVER STOPPED
echo ========================================
echo.
pause