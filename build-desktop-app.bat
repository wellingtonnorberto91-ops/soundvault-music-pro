@echo off
chcp 65001 > nul
title SoundVault MP3 PRO - Empacotador Desktop Windows

echo =========================================================================
echo       🎵 SOUNDVAULT MP3 PRO - EMPACOTAMENTO DESKTOP WINDOWS 🎵
echo =========================================================================
echo.

set "DIST_DIR=%~dp0dist-desktop"
set "APP_NAME=SoundVault-Music-PRO"

echo [1/4] Verificando dependencias do projeto...
if not exist "%~dp0node_modules\electron" (
    echo Instalando Electron e dependencias necessarias...
    call npm install
) else (
    echo [OK] Dependencias e Electron encontrados.
)

echo.
echo [2/4] Criando estrutura de distribuicao em: %DIST_DIR%
if exist "%DIST_DIR%" (
    rmdir /s /q "%DIST_DIR%"
)
mkdir "%DIST_DIR%"
mkdir "%DIST_DIR%\app"

echo.
echo [3/4] Copiando arquivos essenciais da aplicacao...
xcopy /e /i /y "%~dp0public" "%DIST_DIR%\app\public" > nul
xcopy /e /i /y "%~dp0src" "%DIST_DIR%\app\src" > nul
xcopy /e /i /y "%~dp0data" "%DIST_DIR%\app\data" > nul
copy /y "%~dp0server.js" "%DIST_DIR%\app\server.js" > nul
copy /y "%~dp0main.electron.js" "%DIST_DIR%\app\main.electron.js" > nul
copy /y "%~dp0package.json" "%DIST_DIR%\app\package.json" > nul

echo Copiando binarios do Electron runtime...
xcopy /e /i /y "%~dp0node_modules\electron\dist" "%DIST_DIR%" > nul

echo Renomeando electron.exe para %APP_NAME%.exe...
if exist "%DIST_DIR%\electron.exe" (
    ren "%DIST_DIR%\electron.exe" "%APP_NAME%.exe"
)

echo.
echo [4/4] Gerando lancador desktop integrado...
(
echo @echo off
echo cd /d "%%~dp0"
echo start "" "%APP_NAME%.exe" app\main.electron.js
) > "%DIST_DIR%\Iniciar-%APP_NAME%.bat"

echo =========================================================================
echo       EMPACOTAMENTO DESKTOP CONCLUIDO COM SUCESSO!
echo =========================================================================
echo.
echo O aplicativo portatil para Windows foi gerado em:
echo   -%^> %DIST_DIR%
echo.
echo Para executar no seu Windows:
echo   -%^> De dois cliques em: "%DIST_DIR%\Iniciar-%APP_NAME%.bat"
echo   -%^> Ou execute: "%DIST_DIR%\%APP_NAME%.exe app\main.electron.js"
echo =========================================================================
echo.
pause
