@echo off
setlocal
echo CropCare Insight - Desktop installer
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Desktop.ps1" %*
set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" (
  echo.
  echo Desktop installation did not complete. Read the message above.
)
if "%~1"=="" pause
exit /b %EXITCODE%
