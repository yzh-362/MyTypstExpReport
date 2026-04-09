@echo off
chcp 65001 >nul
title 实验报告系统 - 全服务启动

echo ========================================
echo   实验报告系统 - 全服务启动脚本
echo ========================================
echo.

REM 检查 npm
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo 错误: 未找到 npm，请确保 Node.js 已安装
    pause
    exit /b 1
)

REM 检查 uv
where uv >nul 2>nul
if %errorlevel% neq 0 (
    echo 错误: 未找到 uv，请确保 uv 已安装
    pause
    exit /b 1
)

echo 正在启动所有服务...
echo.

REM 使用 PowerShell 启动所有服务
powershell -ExecutionPolicy Bypass -File "%~dp0start-all.ps1" %*

pause
