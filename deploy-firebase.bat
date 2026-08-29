@echo off
chcp 65001 > nul
title SoundVault Music - Deploy no Firebase Hosting

echo ======================================================================
echo           🔥 SOUNDVAULT MUSIC PRO - DEPLOY NO FIREBASE 🔥
echo ======================================================================
echo.

echo [1/3] Verificando autenticação no Firebase CLI...
call npx -y firebase-tools login --no-localhost

echo.
echo [2/3] Publicando aplicativo no Firebase Hosting...
call npx -y firebase-tools deploy --only hosting

echo.
echo ======================================================================
echo ✅ Publicação no Firebase concluída com sucesso!
echo ======================================================================
echo.
pause
