@echo off
chcp 65001 >nul
echo ========================================
echo   启动实验报告系统
echo ========================================
echo.

REM 启动后端
echo [1/3] 启动后端服务 (http://localhost:8000)...
start "后端服务" cmd /k "cd /d %~dp0backend && uv run python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
timeout /t 3 /nobreak >nul

REM 启动学生端
echo [2/3] 启动学生端 (http://localhost:5173)...
start "学生端" cmd /k "cd /d %~dp0 && node ./node_modules/vite/bin/vite.js --port 5173"
timecho [3/3] 启动教师端 (http://localhost:5174)...
start "教师端" cmd /k "cd /d %~dp0teacher && node ../node_modules/vite/bin/vite.js --port 5174"

echo.
echo ========================================
echo   所有服务已启动!
echo ========================================
echo.
echo 访问地址:
echo   学生端: http://localhost:5173
echo   教师端: http://localhost:5174
echo   后端API: http://localhost:8000
echo.
echo 关闭窗口即可停止所有服务
echo.
pause
