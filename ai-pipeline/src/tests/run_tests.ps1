# PowerShell test runner script for AI Pipeline

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "AI Pipeline Test Suite" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# Activate virtual environment if it exists
if (Test-Path "venv\Scripts\Activate.ps1") {
    & "venv\Scripts\Activate.ps1"
} elseif (Test-Path ".venv\Scripts\Activate.ps1") {
    & ".venv\Scripts\Activate.ps1"
}

# Set Python path
$env:PYTHONPATH = "$env:PYTHONPATH;$(Get-Location)"

# Run tests with coverage
Write-Host "Running tests with coverage..." -ForegroundColor Yellow
pytest

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Tests failed!" -ForegroundColor Red
    exit $LASTEXITCODE
}

# Generate coverage report
Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Coverage Summary" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
coverage report

# Open HTML coverage report if requested
if ($args[0] -eq "--html") {
    Write-Host ""
    Write-Host "Opening HTML coverage report..." -ForegroundColor Yellow
    Start-Process "htmlcov\index.html"
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Green
Write-Host "Tests Complete!" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Green
