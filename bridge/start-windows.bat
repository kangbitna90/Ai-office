@echo off
chcp 65001 >nul
title 빛나님 AI 사무실 - 로컬 브릿지
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [오류] Node.js가 설치되어 있지 않습니다.
  echo  https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행해 주세요.
  echo.
  pause
  exit /b 1
)

echo.
echo  ==============================================
echo   빛나님 AI 사무실 - 로컬 브릿지
echo  ==============================================
echo   - 이 창을 닫으면 브릿지가 꺼집니다.
echo   - 브라우저: http://localhost:3456
echo   - 사무실 화면이 같이 뜨고, 오른쪽 위 상태가
echo     '로컬 브릿지' 로 바뀌면 연결 완료입니다.
echo.
echo   (dry-run 으로 먼저 확인하려면: start-windows.bat --dry)
echo  ==============================================
echo.

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3456'"

node server.mjs %*
pause
