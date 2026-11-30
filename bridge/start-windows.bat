@echo off
chcp 65001 >nul
setlocal
title 빛나님 AI 사무실 - 로컬 브릿지
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto :no_node

rem 저장소 루트 - bridge 폴더의 한 단계 위
for %%I in ("%~dp0..") do set "ROOT=%%~fI"

echo.
echo  ==============================================
echo   빛나님 AI 사무실 - 로컬 브릿지
echo  ==============================================
echo   - 이 창을 닫으면 브릿지가 꺼집니다.
echo   - 브라우저: http://localhost:3456
echo   - 사무실 화면이 같이 뜨고, 오른쪽 위 상태가
echo     '로컬 브릿지' 로 바뀌면 연결 완료입니다.
echo.
echo   dry-run 으로 먼저 확인하려면: start-windows.bat --dry
echo  ==============================================

rem ── 자동 업데이트 ────────────────────────────────────────────────
rem   실행할 때마다 GitHub(kangbitna90/Ai-office@main) 의 최신 코드와 맞춥니다.
rem   · ZIP 으로 받아 git 이 없어도 동작합니다. (바뀐 파일만 덮어씀)
rem   · bridge\out · cache · tasks · sync 편지함 같은 사용 기록은 건드리지 않습니다.
rem   · 오프라인이거나 GitHub 이 응답하지 않아도 그냥 지금 파일로 시작합니다.
rem   · 끄는 방법:  start-windows.bat --skip-update   또는   set NO_AUTO_UPDATE=1
rem   (괄호 블록 대신 한 줄 if 를 씁니다 — 폴더 경로에 괄호가 있어도 깨지지 않게)
if not exist "%ROOT%\bridge\auto-update.mjs" echo  [안내] bridge\auto-update.mjs 가 없어 자동 업데이트를 건너뜁니다.
if exist "%ROOT%\bridge\auto-update.mjs" node "%ROOT%\bridge\auto-update.mjs" %*

rem 이미 빌드된 사무실 화면이 있으면 바로 실행
if exist "%ROOT%\dist\index.html" goto :office_ready

if not exist "%ROOT%\package.json" goto :no_repo

echo.
echo  [자동 설치] 사무실 화면을 새로 만듭니다.
echo              처음 설치이거나, 방금 자동 업데이트로 화면 코드가
echo              바뀐 경우입니다. 1~3분 정도 걸릴 수 있으니 창을 닫지 마세요.
echo.

where npm >nul 2>nul
if errorlevel 1 goto :no_npm

pushd "%ROOT%"

echo  [1/2] npm install - 필요한 도구를 내려받습니다.
call npm install
if errorlevel 1 goto :install_failed
echo  [1/2] 완료.
echo.

echo  [2/2] npm run build - 사무실 화면을 만듭니다.
call npm run build
if errorlevel 1 goto :build_failed
echo  [2/2] 완료.
echo.

popd

if exist "%ROOT%\dist\index.html" goto :office_ready
echo  [오류] 빌드는 끝났지만 dist\index.html 이 없습니다.
echo         README 의 문제 해결 항목을 확인해 주세요.
echo.
pause
exit /b 1

:install_failed
popd
echo.
echo  [오류] npm install 에 실패했습니다.
echo         - 인터넷 연결을 확인한 뒤 다시 실행해 주세요.
echo         - 회사나 학교 PC 라면 프록시 설정이 필요할 수 있습니다.
echo.
pause
exit /b 1

:build_failed
popd
echo.
echo  [오류] npm run build 에 실패했습니다.
echo         위에 표시된 오류 메시지를 확인해 주세요.
echo.
pause
exit /b 1

:office_ready
echo  사무실 화면 준비 완료. 브릿지를 시작합니다.
echo.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3456'"

node server.mjs %*
pause
exit /b 0

:no_node
echo.
echo  [오류] Node.js가 설치되어 있지 않습니다.
echo  https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행해 주세요.
echo.
pause
exit /b 1

:no_npm
echo  [오류] npm 을 찾지 못했습니다.
echo         Node.js LTS 를 다시 설치하면 npm 이 함께 설치됩니다.
echo         https://nodejs.org
echo.
pause
exit /b 1

:no_repo
echo  [오류] ai-office 폴더 전체가 아니라 bridge 폴더만 받으신 것 같습니다.
echo         GitHub 에서 저장소를 통째로 내려받아 ZIP 을 풀고,
echo         그 안의 bridge\start-windows.bat 을 실행해 주세요.
echo.
pause
exit /b 1
