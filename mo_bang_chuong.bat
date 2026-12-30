@echo off
chcp 65001 >nul
setlocal

REM Cap nhat URL nay thanh duong dan overlay.html va ma phong 8 ky tu tu mc.html
set "OVERLAY_URL=http://localhost:8000/overlay.html?room=abcd1234&mode=mini"

if not defined OVERLAY_URL goto missing_url

set "BROWSER_EXE="

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if defined BROWSER_EXE goto launch

if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if defined BROWSER_EXE goto launch

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if defined BROWSER_EXE goto launch

if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if defined BROWSER_EXE goto launch

echo Khong tim thay Microsoft Edge hoac Google Chrome.
echo Hay mo thu cong duong dan: %OVERLAY_URL%
pause
exit /b 1

:missing_url
echo Bien OVERLAY_URL dang de trong. Hay mo file .bat nay va dien URL overlay.html.
pause
exit /b 1

:launch
echo Dang mo bang chuong: %OVERLAY_URL%
echo Dung PowerToys Always on Top (Win + Ctrl + T) de ghim cua so len tren PowerPoint.
start "" "%BROWSER_EXE%" --app="%OVERLAY_URL%" --window-size=400,520 --window-position=1480,40
endlocal
exit /b 0
