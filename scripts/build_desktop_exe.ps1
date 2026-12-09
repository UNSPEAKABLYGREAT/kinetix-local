$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$pwaDir = Join-Path $repoRoot "kinetix-local"
$distDir = Join-Path $pwaDir "dist"
$desktopDir = Join-Path $repoRoot "kinetix-desktop"
$wwwDir = Join-Path $desktopDir "www"
$buildResDir = Join-Path $desktopDir "build"
$finalExe = Join-Path $repoRoot "KinetixLocal-Setup-1.0.0.exe"

Write-Host "==> [1/4] Building Kinetix Local production bundle..."
Push-Location $pwaDir
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "Vite build failed" }
} finally {
    Pop-Location
}

Write-Host "==> [2/4] Syncing built bundle & 99-lang Whisper model into desktop shell..."
if (Test-Path $wwwDir) { Remove-Item -Path $wwwDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $wwwDir | Out-Null
Copy-Item -Path (Join-Path $distDir "*") -Destination $wwwDir -Recurse -Force

Write-Host "==> [3/4] Generating Obsidian & Amber desktop icon (512x512 PNG)..."
New-Item -ItemType Directory -Force -Path $buildResDir | Out-Null
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap(512, 512)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 7, 7, 8))
$g.FillRectangle($bgBrush, 0, 0, 512, 512)
$glowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(46, 245, 158, 11))
$g.FillEllipse($glowBrush, 44, 44, 424, 424)
$sparkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 245, 158, 11))
$pts = [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point(190, 88)),
    (New-Object System.Drawing.Point(322, 88)),
    (New-Object System.Drawing.Point(254, 224)),
    (New-Object System.Drawing.Point(362, 224)),
    (New-Object System.Drawing.Point(184, 424)),
    (New-Object System.Drawing.Point(234, 274)),
    (New-Object System.Drawing.Point(144, 274))
)
$g.FillPolygon($sparkBrush, $pts)
$g.Dispose()
$bmp.Save((Join-Path $buildResDir "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

Write-Host "==> [4/4] Packaging Windows Setup EXE via Electron Builder..."
Push-Location $desktopDir
try {
    if (-not (Test-Path (Join-Path $desktopDir "node_modules"))) {
        & npm.cmd install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
    }
    $env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
    & npm.cmd run dist:win
    if ($LASTEXITCODE -ne 0) { throw "Electron Builder failed" }
} finally {
    Pop-Location
}

$builtExe = Join-Path $desktopDir "dist-electron\KinetixLocal-Setup-1.0.0.exe"
if (-not (Test-Path $builtExe)) { throw "Expected installer not found at $builtExe" }
Copy-Item -Force $builtExe $finalExe
$info = Get-Item $finalExe
Write-Host "SUCCESS! Built: $($info.FullName) ($([Math]::Round($info.Length / 1MB, 2)) MB)"
