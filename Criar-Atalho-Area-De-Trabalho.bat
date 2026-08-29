@echo off
setlocal enabledelayedexpansion
title Instalador de Atalho - SoundVault Desktop
cd /d "%~dp0"

echo =======================================================
echo   Instalando Atalho do SoundVault na Area de Trabalho...
echo =======================================================
echo.

node -e "
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectDir = path.resolve(__dirname);
const electronExe = path.join(projectDir, 'node_modules', 'electron', 'dist', 'electron.exe');
const mainJs = path.join(projectDir, 'main.electron.js');

const vbsScript = \`
Set oWS = CreateObject(\"WScript.Shell\")
sDesktop = oWS.SpecialFolders(\"Desktop\")
sLinkFile = sDesktop & \"\\\\SoundVault MP3 PRO.lnk\"
Set oLink = oWS.CreateShortcut(sLinkFile)
oLink.TargetPath = \"\${electronExe.replace(/\\\\/g, '\\\\\\\\')}\"
oLink.Arguments = \"\\\"\${mainJs.replace(/\\\\/g, '\\\\\\\\')}\\\"\"
oLink.WorkingDirectory = \"\${projectDir.replace(/\\\\/g, '\\\\\\\\')}\"
oLink.Description = \"SoundVault MP3 PRO - Player e Downloader Desktop\"
oLink.Save
\`;

const tempVbs = path.join(process.env.TEMP || '.', 'create-soundvault-link.vbs');
fs.writeFileSync(tempVbs, vbsScript, 'utf8');
execSync('cscript //Nologo \"' + tempVbs + '\"');
try { fs.unlinkSync(tempVbs); } catch (_) {}
"

echo.
echo [SUCESSO] O atalho "SoundVault MP3 PRO" foi configurado na sua Area de Trabalho!
echo Agora voce pode dar um duplo-clique no atalho para abrir o aplicativo desktop.
echo.
pause
