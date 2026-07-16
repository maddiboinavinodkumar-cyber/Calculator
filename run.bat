@echo off
title 3D Smart Calculator Startup
echo ===================================================
echo   3D Smart Calculator Setup & Deployment Script
echo ===================================================
echo.

:: Check Python installation
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in system PATH.
    echo Please install Python (3.8+) and try again.
    pause
    exit /b 1
)

:: Create virtual env if it doesn't exist
if not exist .venv (
    echo [INFO] Creating Python virtual environment (.venv)...
    python -m venv .venv
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to create virtual environment.
        pause
        exit /b 1
    )
)

:: Activate virtual environment
echo [INFO] Activating virtual environment...
call .venv\Scripts\activate

:: Upgrade pip and install requirements
echo [INFO] Installing/Updating dependencies...
python -m pip install --upgrade pip
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
)

:: Run backend server
echo [INFO] Starting Flask server...
echo Access the calculator at http://127.0.0.1:5000/
echo.
python backend/app.py
pause
