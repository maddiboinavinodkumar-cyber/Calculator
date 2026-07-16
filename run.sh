#!/bin/bash
echo "==================================================="
echo "  3D Smart Calculator Setup & Deployment Script"
echo "==================================================="
echo ""

# Check Python3 installation
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python3 is not installed or not in PATH."
    echo "Please install Python 3 and try again."
    exit 1
fi

# Create virtual env if it doesn't exist
if [ ! -d ".venv" ]; then
    echo "[INFO] Creating Python virtual environment (.venv)..."
    python3 -m venv .venv
    if [ $? -ne 0 ]; then
        echo "[ERROR] Failed to create virtual environment."
        exit 1
    fi
fi

# Activate virtual environment
echo "[INFO] Activating virtual environment..."
source .venv/bin/activate

# Upgrade pip and install requirements
echo "[INFO] Installing/Updating dependencies..."
python3 -m pip install --upgrade pip
pip install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "[ERROR] Failed to install dependencies."
    exit 1
fi

# Run backend server
echo "[INFO] Starting Flask server..."
echo "Access the calculator at http://127.0.0.1:5000/"
echo ""
python3 backend/app.py
