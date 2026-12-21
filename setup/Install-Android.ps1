#requires -Version 5.1
<#
.SYNOPSIS
  Verifies the CropCare Insight Android APK and installs it through ADB when a
  device is connected. Otherwise it explains how to install the APK manually.
.PARAMETER Serial
  ADB serial number of the target device, needed when more than one device is
  connected (see "adb devices").
#>
[CmdletBinding()]
param(
  [string]$Serial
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

function Find-Adb {
  $command = Get-Command adb -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  $candidates = @()
  if ($env:ANDROID_HOME) { $candidates += (Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe') }
  if ($env:ANDROID_SDK_ROOT) { $candidates += (Join-Path $env:ANDROID_SDK_ROOT 'platform-tools\adb.exe') }
  if ($env:LOCALAPPDATA) {
    $candidates += (Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe')
    $candidates += (Join-Path $env:LOCALAPPDATA 'Android\android-sdk\platform-tools\adb.exe')
  }
  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path -LiteralPath $candidate)) { return $candidate }
  }
  return $null
}

function Start-AdbServer {
  param([string]$AdbPath)
  # Start the daemon without capturing output through PowerShell. On a cold
  # start the daemon can inherit captured output pipes and keep them open, which
  # would make a later captured "adb devices" call wait forever.
  $process = Start-Process -FilePath $AdbPath -ArgumentList 'start-server' -WindowStyle Hidden -PassThru
  $process.WaitForExit()
}

function Invoke-AdbCommand {
  param(
    [string]$AdbPath,
    [string[]]$Arguments
  )
  # adb writes daemon startup lines to stderr. With $ErrorActionPreference set
  # to Stop, Windows PowerShell would turn those lines into a terminating error.
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $lines = @(& $AdbPath @Arguments 2>&1 | ForEach-Object { $_.ToString() })
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  return [pscustomobject]@{
    Output = (($lines -join "`n").Trim())
    ExitCode = $exitCode
  }
}

function Show-ManualSteps {
  param([System.IO.FileInfo]$Apk)
  Write-Host ''
  Write-Host 'Install manually on the phone (no ADB connection needed):'
  Write-Host "  1. Copy this file to the phone's Downloads folder:"
  Write-Host "       $($Apk.FullName)"
  Write-Host '     (Use a USB cable, Bluetooth, or any file transfer method you trust.)'
  Write-Host '  2. On the phone, open Files / Downloads and tap the APK.'
  Write-Host '  3. If prompted, allow "Install unknown apps" for Files, then tap Install.'
  Write-Host '  4. Open CropCare Insight and enter your CropCare server address on the sign-in screen.'
  Write-Host ''
  Write-Host 'To install with ADB instead: enable Developer options and USB debugging on the'
  Write-Host 'phone, connect it by USB, approve the debugging prompt, and run this script again.'
}

try {
  $apk = Get-ChildItem -LiteralPath $PSScriptRoot -Filter 'CropCare-Insight-*-android.apk' |
    Sort-Object Name -Descending |
    Select-Object -First 1
  if (-not $apk) {
    throw "No CropCare-Insight-*-android.apk file was found in $PSScriptRoot."
  }

  $sumsFile = Join-Path $PSScriptRoot 'SHA256SUMS.txt'
  $expected = Get-ExpectedSha256 -SumsPath $sumsFile -FileName $apk.Name
  if ($expected) {
    Write-Host "Verifying $($apk.Name) ..."
    $actual = (Get-FileHash -LiteralPath $apk.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $expected) {
      throw "Checksum mismatch for $($apk.Name). The file may be incomplete or modified; download it again."
    }
    Write-Host 'Checksum OK.'
  } else {
    Write-Warning 'SHA256SUMS.txt was not found; skipping checksum verification.'
  }

  $adb = Find-Adb
  if (-not $adb) {
    Write-Host 'ADB was not found on this computer.'
    Show-ManualSteps -Apk $apk
    exit 0
  }

  Write-Host 'Looking for a connected Android device ...'
  Start-AdbServer -AdbPath $adb
  $devicesResult = Invoke-AdbCommand -AdbPath $adb -Arguments @('devices')
  $devices = @()
  foreach ($line in ($devicesResult.Output -split "`r?`n")) {
    if ($line.Trim() -match '^(\S+)\s+(device|unauthorized|offline|recovery|sideload|authorizing)$') {
      $devices += [pscustomobject]@{ Serial = $Matches[1]; State = $Matches[2] }
    }
  }

  $target = $null
  if ($Serial) {
    $target = $devices | Where-Object { $_.Serial -eq $Serial } | Select-Object -First 1
    if (-not $target) {
      throw "Device '$Serial' is not connected. Connected: $(($devices | ForEach-Object { $_.Serial }) -join ', ')"
    }
  } else {
    $ready = @($devices | Where-Object { $_.State -eq 'device' })
    if ($ready.Count -eq 1) {
      $target = $ready[0]
    } elseif ($ready.Count -gt 1) {
      throw "More than one device is connected ($(($ready | ForEach-Object { $_.Serial }) -join ', ')). Run: .\Install-Android.ps1 -Serial <serial>"
    }
  }

  if (-not $target -or $target.State -ne 'device') {
    $blocked = @($devices | Where-Object { $_.State -ne 'device' })
    if ($blocked.Count -gt 0) {
      Write-Host ''
      Write-Host "A device is connected but not ready for installs (state: $($blocked[0].State))." -ForegroundColor Yellow
      Write-Host 'Unlock the phone, reconnect the USB cable if needed, and tap "Allow" on the USB debugging prompt.'
    } else {
      Write-Host 'No Android device is connected through ADB.'
    }
    Show-ManualSteps -Apk $apk
    exit 0
  }

  Write-Host "Installing on $($target.Serial) ..."
  $installResult = Invoke-AdbCommand -AdbPath $adb -Arguments @('-s', $target.Serial, 'install', '-r', $apk.FullName)
  $installOutput = $installResult.Output
  if ($installResult.ExitCode -ne 0 -or $installOutput -notmatch '(?m)^Success\s*$') {
    Write-Host $installOutput
    throw 'ADB could not install the APK. Check the phone screen for prompts and try again.'
  }

  Write-Host ''
  Write-Host "CropCare Insight was installed on $($target.Serial)."
  Write-Host 'On the phone, open CropCare Insight, then connect it to your CropCare server:'
  Write-Host '  - Same Wi-Fi (no cloud): run "npm run serve:lan" on the PC and enter http://<PC-IP>:8080'
  Write-Host '  - Internet: enter your Cloud Run HTTPS URL, for example https://cropcare-insight-xxxx.run.app'
  Write-Host 'Tap "Connect" (the address is checked first), then sign in or create an account.'
  exit 0
} catch {
  Write-Host ''
  Write-Host "Android install failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
