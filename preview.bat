@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%ROOT%launch.ps1" -PreviewOnly
