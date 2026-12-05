@echo off
setlocal
cd /d "%~dp0"
echo Wanjian Xianjie - http://127.0.0.1:8765
where py >nul 2>nul
if %errorlevel% equ 0 (
  py -3 -m http.server 8765 --bind 127.0.0.1
) else (
  python -m http.server 8765 --bind 127.0.0.1
)
