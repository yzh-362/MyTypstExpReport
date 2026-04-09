#!/usr/bin/env pwsh
# Experiment Report System - All-in-One Test Script
# Tests all services and functionality

param(
    [switch]$Verbose,
    [int]$TimeoutSeconds = 30
)

$ErrorActionPreference = "Stop"
$script:TestResults = @()
$script:AllPassed = $true

function Write-TestHeader {
    param([string]$Message)
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  $Message" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
}

function Write-TestResult {
    param(
        [string]$TestName,
        [bool]$Passed,
        [string]$Message = ""
    )
    $status = if ($Passed) { "PASS" } else { "FAIL" }
    $color = if ($Passed) { "Green" } else { "Red" }
    Write-Host "[$status] $TestName" -ForegroundColor $color
    if ($Message -and $Verbose) {
        Write-Host "  $Message" -ForegroundColor Gray
    }
    $script:TestResults += [PSCustomObject]@{
        Test = $TestName
        Passed = $Passed
        Message = $Message
    }
    if (-not $Passed) {
        $script:AllPassed = $false
    }
}

function Test-Port {
    param(
        [string]$HostName = "localhost",
        [int]$Port,
        [int]$TimeoutMs = 1000
    )
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $connection = $client.BeginConnect($HostName, $Port, $null, $null)
        $success = $connection.AsyncWaitHandle.WaitOne($TimeoutMs, $false)
        if ($success) {
            $client.EndConnect($connection)
            $client.Close()
            return $true
        }
        $client.Close()
        return $false
    } catch {
        return $false
    }
}

function Test-HttpEndpoint {
    param(
        [string]$Url,
        [string]$Method = "GET",
        [int]$ExpectedStatus = 200,
        [int]$TimeoutSec = 5
    )
    try {
        $response = Invoke-WebRequest -Uri $Url -Method $Method -TimeoutSec $TimeoutSec -ErrorAction Stop
        return $response.StatusCode -eq $ExpectedStatus
    } catch {
        return $false
    }
}

# ==================== Start Testing ====================

Write-Host ""
Write-Host "    ========================================" -ForegroundColor Blue
Write-Host "      Experiment Report System - Test All" -ForegroundColor Blue
Write-Host "    ========================================" -ForegroundColor Blue
Write-Host ""

# 1. Environment Dependencies
Write-TestHeader "1. Environment Dependencies"

# Check Node.js
try {
    $nodeVersion = node --version 2>$null
    Write-TestResult -TestName "Node.js Installed" -Passed ($nodeVersion -match "^v\d+") -Message $nodeVersion
} catch {
    Write-TestResult -TestName "Node.js Installed" -Passed $false -Message "Not installed"
}

# Check npm
try {
    $npmVersion = npm --version 2>$null
    Write-TestResult -TestName "npm Installed" -Passed ($npmVersion -match "^\d+") -Message $npmVersion
} catch {
    Write-TestResult -TestName "npm Installed" -Passed $false -Message "Not installed"
}

# Check uv
try {
    $uvVersion = uv --version 2>$null
    Write-TestResult -TestName "uv Installed" -Passed ($uvVersion -match "uv \d+") -Message $uvVersion
} catch {
    Write-TestResult -TestName "uv Installed" -Passed $false -Message "Not installed"
}

# Check Python
try {
    $pythonVersion = python --version 2>&1
    Write-TestResult -TestName "Python Installed" -Passed ($pythonVersion -match "Python \d+") -Message $pythonVersion
} catch {
    Write-TestResult -TestName "Python Installed" -Passed $false -Message "Not installed"
}

# 2. Project File Structure
Write-TestHeader "2. Project File Structure"

$requiredFiles = @(
    "package.json",
    "backend/main.py",
    "backend/pyproject.toml",
    "src/App.tsx",
    "teacher/package.json",
    "teacher/src/App.tsx",
    "start-simple.bat",
    "backend/start-uv.bat"
)

foreach ($file in $requiredFiles) {
    $exists = Test-Path -Path $file -PathType Leaf
    Write-TestResult -TestName "File exists: $file" -Passed $exists
}

# 3. Backend Dependencies
Write-TestHeader "3. Backend Dependencies"

$originalDir = Get-Location
Set-Location -Path "backend"

try {
    # Check virtual environment
    $venvExists = Test-Path -Path ".venv" -PathType Container
    Write-TestResult -TestName "Virtual environment exists" -Passed $venvExists

    # Check if dependencies are installed (uv pip list shows installed packages)
    try {
        $pipList = uv pip list 2>&1
        $hasPackages = ($pipList | Select-String -Pattern "fastapi|uvicorn|sqlalchemy" | Measure-Object).Count -gt 0
        Write-TestResult -TestName "Backend dependencies installed" -Passed $hasPackages -Message "Core packages found"
    } catch {
        Write-TestResult -TestName "Backend dependencies installed" -Passed $false -Message $_.Exception.Message
    }
} finally {
    Set-Location -Path $originalDir
}

# 4. Frontend Dependencies
Write-TestHeader "4. Frontend Dependencies"

# Student frontend
$studentNodeModules = Test-Path -Path "node_modules" -PathType Container
Write-TestResult -TestName "Student node_modules exists" -Passed $studentNodeModules

# Teacher frontend
$teacherNodeModules = Test-Path -Path "teacher/node_modules" -PathType Container
Write-TestResult -TestName "Teacher node_modules exists" -Passed $teacherNodeModules

# 5. Service Status
Write-TestHeader "5. Service Status Check"

$backendRunning = Test-Port -Port 8000
$backendStatus = if ($backendRunning) { "Running" } else { "Not Running" }
Write-TestResult -TestName "Backend Service (Port 8000)" -Passed $backendRunning -Message $backendStatus

$studentRunning = Test-Port -Port 5173
$studentStatus = if ($studentRunning) { "Running" } else { "Not Running" }
Write-TestResult -TestName "Student Frontend (Port 5173)" -Passed $studentRunning -Message $studentStatus

$teacherRunning = Test-Port -Port 5174
$teacherStatus = if ($teacherRunning) { "Running" } else { "Not Running" }
Write-TestResult -TestName "Teacher Frontend (Port 5174)" -Passed $teacherRunning -Message $teacherStatus

# 6. API Endpoints (if services running)
Write-TestHeader "6. API Endpoint Tests"

if ($backendRunning) {
    # Test health check
    $healthOk = Test-HttpEndpoint -Url "http://localhost:8000/api/health"
    Write-TestResult -TestName "Health check endpoint" -Passed $healthOk
    
    # Test docs endpoint (should be accessible without auth)
    $docsOk = Test-HttpEndpoint -Url "http://localhost:8000/docs"
    Write-TestResult -TestName "API docs endpoint" -Passed $docsOk
} else {
    Write-Host "  Skipping API tests (backend not running)" -ForegroundColor Yellow
}

# 7. Database
Write-TestHeader "7. Database Check"

$dbFiles = @(
    "backend/reports.db",
    "backend/reports_materials.db",
    "backend/reports_experiment_data.db"
)

foreach ($db in $dbFiles) {
    $exists = Test-Path -Path $db -PathType Leaf
    $dbName = Split-Path $db -Leaf
    Write-TestResult -TestName "Database exists: $dbName" -Passed $exists
}

# ==================== Test Summary ====================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Test Summary" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

$totalTests = $script:TestResults.Count
$passedTests = ($script:TestResults | Where-Object { $_.Passed }).Count
$failedTests = $totalTests - $passedTests

Write-Host "Total Tests: $totalTests" -ForegroundColor White
Write-Host "Passed: $passedTests" -ForegroundColor Green
Write-Host "Failed: $failedTests" -ForegroundColor $(if ($failedTests -gt 0) { "Red" } else { "Green" })

Write-Host ""
Write-Host "Detailed Results:" -ForegroundColor White
$script:TestResults | Format-Table -Property Test, @{Name="Status"; Expression={if ($_.Passed) { "PASS" } else { "FAIL" }}; Alignment="Center"}, Message -AutoSize

if ($script:AllPassed) {
    Write-Host ""
    Write-Host "All tests passed!" -ForegroundColor Green
    exit 0
} else {
    Write-Host ""
    Write-Host "Some tests failed. Please check the results above." -ForegroundColor Red
    if (-not $backendRunning -or -not $studentRunning -or -not $teacherRunning) {
        Write-Host ""
        Write-Host "Hint: Services not running. Please run start-simple.bat first." -ForegroundColor Yellow
    }
    exit 1
}
