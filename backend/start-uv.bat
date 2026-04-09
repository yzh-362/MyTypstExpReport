@echo off
echo Starting Typst Experiment Report System Backend with uv...
echo.

REM Check if uv is installed
uv --version >nul 2>&1
if errorlevel 1 (
    echo uv is not installed!
    echo Please install uv first: https://github.com/astral-sh/uv
    echo Or run: pip install uv
    pause
    exit /b 1
)

REM Create virtual environment and install dependencies
echo Creating virtual environment and installing dependencies...
uv sync

REM Check if .env exists
if not exist ".env" (
    echo Creating .env file from .env.example...
    copy .env.example .env
    echo.
    echo IMPORTANT: Please edit .env and add your API keys!
    echo.
)

REM Start the server
echo.
echo Starting server...
uv run python main.py

pause
