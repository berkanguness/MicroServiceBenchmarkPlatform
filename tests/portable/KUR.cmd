@echo off
setlocal
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install.ps1" -Apply
if errorlevel 1 (pause & exit /b 1)
pause
