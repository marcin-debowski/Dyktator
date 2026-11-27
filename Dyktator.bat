@echo off
chcp 65001 >nul
title Dyktator - serwer gry
cd /d "%~dp0"
if exist node_modules goto run
echo Brak folderu node_modules. Najpierw, z dostepem do internetu, uruchom: npm install
pause
exit /b 1
:run
call npm start
pause
