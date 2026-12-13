@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Al Saudi Driver Tracker

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is not installed. Please install Node.js LTS from https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules\pdfjs-dist" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo Failed to install dependencies.
        pause
        exit /b 1
    )
)

echo Starting Al Saudi Tracker at http://localhost:3000 ...
start "" cmd /c "timeout /t 3 >nul && start http://localhost:3000"
call npm run dev
pause
