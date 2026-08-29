@echo off
setlocal enabledelayedexpansion
title SoundVault MP3 PRO - Desktop App
cd /d "%~dp0"

echo ====================================================
echo   Iniciando SoundVault MP3 PRO para Computador...
echo ====================================================
echo.

set "ELECTRON_EXE=%~dp0node_modules\electron\dist\electron.exe"
set "MAIN_JS=%~dp0main.electron.js"

if exist "!ELECTRON_EXE!" (
    start "" "!ELECTRON_EXE!" "!MAIN_JS!"
    exit /b 0
)

:: Fallback se necessário
node "%~dp0server.js"
