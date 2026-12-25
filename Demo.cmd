@echo off
chcp 65001 >nul
title Hafıza Evreni
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js bulunamadı. Kur: nodejs.org
  pause
  exit /b 1
)
node "%~dp0src\baslat.mjs" --demo
if errorlevel 1 pause
