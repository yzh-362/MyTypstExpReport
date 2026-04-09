#!/usr/bin/env pwsh
# 启动所有服务脚本 - 并行启动
# 学生端: http://localhost:5173
# 教师端: http://localhost:5174
# 后端API: http://localhost:8000

param(
    [switch]$SkipBackend,
    [switch]$SkipStudent,
    [switch]$SkipTeacher
)

$ErrorActionPreference = "Continue"

function Write-ColorOutput {
    param(
        [string]$Message,
        [string]$Color = "White"
    )
    Write-Host $Message -ForegroundColor $Color
}

Write-ColorOutput "========================================" "Cyan"
Write-ColorOutput "  实验报告系统 - 全服务启动脚本" "Cyan"
Write-ColorOutput "========================================" "Cyan"
Write-Host ""

# 检查依赖
Write-ColorOutput "检查依赖..." "Yellow"

if (-not $SkipBackend) {
    $uvPath = Get-Command uv -ErrorAction SilentlyContinue
    if (-not $uvPath) {
        Write-ColorOutput "错误: 未找到 uv 命令，请确保 uv 已安装并添加到 PATH" "Red"
        exit 1
    }
    Write-ColorOutput "  uv: 已找到" "Green"
}

$nodePath = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodePath) {
    Write-ColorOutput "错误: 未找到 node 命令，请确保 Node.js 已安装" "Red"
    exit 1
}
Write-ColorOutput "  node: 已找到" "Green"

Write-Host ""

# 存储进程对象
$processes = @()

# 启动后端
if (-not $SkipBackend) {
    Write-ColorOutput "启动后端服务 (http://localhost:8000)..." "Yellow"
    $backendProcess = Start-Process -FilePath "uv" -ArgumentList "run", "python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload" -WorkingDirectory "$PSScriptRoot\backend" -WindowStyle Normal -PassThru
    $processes += $backendProcess
    Write-ColorOutput "  后端服务进程已启动 (PID: $($backendProcess.Id))" "Green"
    Write-Host ""
}

# 启动学生端
if (-not $SkipStudent) {
    Write-ColorOutput "启动学生端 (http://localhost:5173)..." "Yellow"
    $studentProcess = Start-Process -FilePath "node" -ArgumentList "./node_modules/vite/bin/vite.js", "--port", "5173" -WorkingDirectory $PSScriptRoot -WindowStyle Normal -PassThru
    $processes += $studentProcess
    Write-ColorOutput "  学生端进程已启动 (PID: $($studentProcess.Id))" "Green"
    Write-Host ""
}

# 启动教师端
if (-not $SkipTeacher) {
    Write-ColorOutput "启动教师端 (http://localhost:5174)..." "Yellow"
    $teacherProcess = Start-Process -FilePath "node" -ArgumentList "../node_modules/vite/bin/vite.js", "--port", "5174" -WorkingDirectory "$PSScriptRoot\teacher" -WindowStyle Normal -PassThru
    $processes += $teacherProcess
    Write-ColorOutput "  教师端进程已启动 (PID: $($teacherProcess.Id))" "Green"
    Write-Host ""
}

Write-ColorOutput "========================================" "Cyan"
Write-ColorOutput "  所有服务已启动!" "Green"
Write-ColorOutput "========================================" "Cyan"
Write-Host ""
Write-ColorOutput "访问地址:" "Yellow"
if (-not $SkipStudent) {
    Write-ColorOutput "  学生端: http://localhost:5173" "White"
}
if (-not $SkipTeacher) {
    Write-ColorOutput "  教师端: http://localhost:5174" "White"
}
if (-not $SkipBackend) {
    Write-ColorOutput "  后端API: http://localhost:8000" "White"
}
Write-Host ""
Write-ColorOutput "按 Ctrl+C 或关闭此窗口停止所有服务" "Yellow"
Write-Host ""

# 等待用户按任意键停止
Write-ColorOutput "等待服务运行中..." "Gray"

# 监控进程状态
try {
    while ($true) {
        $allRunning = $true
        foreach ($proc in $processes) {
            if ($proc.HasExited) {
                Write-ColorOutput "警告: 进程 $($proc.Id) 已退出" "Red"
                $allRunning = $false
            }
        }
        if (-not $allRunning) {
            break
        }
        Start-Sleep -Seconds 1
    }
} finally {
    Write-Host ""
    Write-ColorOutput "正在停止所有服务..." "Yellow"
    foreach ($proc in $processes) {
        if (-not $proc.HasExited) {
            try {
                Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
                Write-ColorOutput "  已停止进程 $($proc.Id)" "Gray"
            } catch {
                Write-ColorOutput "  停止进程 $($proc.Id) 时出错: $_" "Red"
            }
        }
    }
    Write-ColorOutput "所有服务已停止" "Green"
}
