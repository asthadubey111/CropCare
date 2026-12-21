#requires -Version 5.1
<#
.SYNOPSIS
  Verifies and launches the CropCare Insight Windows installer found next to
  this script.
.PARAMETER Silent
  Run the installer without its wizard (per-user default location, no prompts).
#>
[CmdletBinding()]
param(
  [switch]$Silent
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-ExpectedSha256 {
  param(
    [string]$SumsPath,
    [string]$FileName
  )
  if (-not (Test-Path -LiteralPath $SumsPath)) { return $null }
  foreach ($line in Get-Content -LiteralPath $SumsPath) {
    if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
      if ($Matches[2].Trim() -eq $FileName) { return $Matches[1].ToLowerInvariant() }
    }
  }
  throw "SHA256SUMS.txt has no entry for $FileName. Download the full setup folder again."
}

try {
  $installer = Get-ChildItem -LiteralPath $PSScriptRoot -Filter 'CropCare-Insight-Setup-*-x64.exe' |
    Sort-Object Name -Descending |
    Select-Object -First 1
  if (-not $installer) {
    throw "No CropCare-Insight-Setup-*-x64.exe file was found in $PSScriptRoot."
  }

  $sumsFile = Join-Path $PSScriptRoot 'SHA256SUMS.txt'
  $expected = Get-ExpectedSha256 -SumsPath $sumsFile -FileName $installer.Name
  if ($expected) {
    Write-Host "Verifying $($installer.Name) ..."
    $actual = (Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $expected) {
      throw "Checksum mismatch for $($installer.Name). The file may be incomplete or modified; download it again."
    }
    Write-Host 'Checksum OK.'
  } else {
    Write-Warning 'SHA256SUMS.txt was not found; skipping checksum verification.'
  }

  Write-Host ''
  Write-Host 'Starting the CropCare Insight installer.'
  Write-Host 'If Windows SmartScreen says "Windows protected your PC", choose More info, then Run anyway.'
  Write-Host 'This installer is not code-signed.'
  Write-Host ''

  $arguments = @()
  if ($Silent) { $arguments += '/S' }
  $process = Start-Process -FilePath $installer.FullName -ArgumentList $arguments -PassThru
  $process.WaitForExit()
  $code = $process.ExitCode

  if ($code -eq 0) {
    Write-Host ''
    Write-Host 'Desktop installation finished.'
    Write-Host 'Open "CropCare Insight" from the Start menu or the Desktop shortcut.'
    Write-Host 'The app keeps its local records in your Windows user profile and needs no server.'
  } else {
    Write-Host ''
    Write-Host "The installer exited with code $code."
    Write-Host 'If you cancelled the wizard, nothing was changed.'
  }
  exit $code
} catch {
  Write-Host ''
  Write-Host "Desktop install failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
