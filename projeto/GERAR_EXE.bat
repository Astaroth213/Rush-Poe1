@echo off
chcp 65001 >nul
title Gerando o Rush PoE 1.exe
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  O Node.js nao foi encontrado.
  echo  Instale a versao LTS em https://nodejs.org e rode este arquivo de novo.
  pause
  exit /b
)
echo.
echo  [1/3] Baixando as ferramentas...
call npm install
if errorlevel 1 goto erro
echo.
for /f "tokens=1 delims=v." %%v in ('node -v') do set NODEMAJ=%%v
if exist "%LOCALAPPDATA%\electron\Cache" if %NODEMAJ% GEQ 23 goto montar
echo  [2/3] Baixando o Electron (so na primeira vez, pode levar alguns minutos)...
echo        Nao clique dentro desta janela: isso pausa o processo.
call npx electron-packager . "Rush PoE 1" --platform=win32 --arch=x64 --out=dist --overwrite --icon=icon.ico --ignore=^/dist --ignore=GERAR_EXE --ignore=LEIA-ME --ignore=montar
if exist "dist\Rush PoE 1-win32-x64\Rush PoE 1.exe" goto pronto
:montar
echo.
echo  [3/3] Montando o programa pelo Windows...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0montar.ps1"
if not exist "dist\Rush PoE 1-win32-x64\Rush PoE 1.exe" goto erro
:pronto
echo.
echo  Pronto! O programa esta na pasta: dist\Rush PoE 1-win32-x64
start "" "%~dp0dist\Rush PoE 1-win32-x64"
pause
exit /b
:erro
echo.
echo  ======================================================
echo  Nao deu certo. Tire um print das ultimas linhas
echo  e mande na conversa.
echo  ======================================================
pause
