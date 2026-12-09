@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel% equ 0 (
  py -3 tools\serve-live-h5.py
) else (
  python tools\serve-live-h5.py
)
