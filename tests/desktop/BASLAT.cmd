@echo off
setlocal
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0YM491-Automation.ps1"
if errorlevel 1 pause
