$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$python = Get-Command py -ErrorAction SilentlyContinue
if ($python) {
    py -3 .\setup_env.py
}
else {
    $python = Get-Command python -ErrorAction SilentlyContinue
    if (-not $python) {
        throw "Khong tim thay Python. Hay cai Python 3 va thu lai."
    }
    python .\setup_env.py
}

Write-Host ""
Write-Host "Xem va thay doi .env neu can, sau do chay:"
Write-Host "  docker compose up --build"
