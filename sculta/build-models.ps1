# L'Arbre Astral (Holiday 2026) — Reproducible Sculta CAD Build Pipeline
# Compiles all 6 parametric .sculta scripts into strict watertight glTF 2.0 (.glb) assets in public/models/
param(
    [string]$ScultaExe = "C:\Users\THIMIRA\AppData\Local\sculta\bin\sculta.exe"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $ScultaExe)) {
    throw "Sculta executable not found at: $ScultaExe"
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RepoRoot "public\models"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$Models = @(
    "plinth",
    "tree_tiers",
    "clockwork_core",
    "ornaments",
    "ribbons_topper",
    "gifts"
)

Write-Host "Building L'Arbre Astral 3D CAD assets with $(& $ScultaExe --version)..." -ForegroundColor Cyan

foreach ($name in $Models) {
    $src = Join-Path $PSScriptRoot "$name.sculta"
    $dst = Join-Path $OutDir "$name.glb"
    Write-Host ""
    Write-Host "=== [$name] $src -> $dst ===" -ForegroundColor Yellow
    & $ScultaExe eval --strict --critique --scene --out $dst $src
    if ($LASTEXITCODE -ne 0) {
        throw "Sculta strict build failed for $name (exit code $LASTEXITCODE)"
    }
    $sizeKb = [Math]::Round((Get-Item $dst).Length / 1KB, 1)
    Write-Host "  -> Built $name.glb ($sizeKb KB)" -ForegroundColor Green
}

Write-Host ""
Write-Host "All 6 watertight .glb assets built cleanly in $OutDir!" -ForegroundColor Green
