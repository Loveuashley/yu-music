@echo off
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" goto missing
if not exist "..\node_modules\@neteasecloudmusicapienhanced\api\main.js" goto missing
"node_modules\electron\dist\electron.exe" .
if errorlevel 1 pause
exit /b
:missing
echo Missing dependencies. Run npm ci in the project and desktop directories.
pause
