@echo off
setlocal
echo CropCare Insight - Android installer
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Android.ps1" %*
set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" (
  echo.
  echo Android installation did not complete. Read the message above.
)
if "%~1"=="" pause
exit /b %EXITCODE%
