@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
echo [Antigravity Zero-G Studio] Starting Visual Configurator...
powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%ROOT%studio.ps1"
