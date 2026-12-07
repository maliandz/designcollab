@echo off
rem Runs the installer build from the project root. Kept as a script because the
rem elevated launcher passes a single token, without && or cd /d chaining.
cd /d "%~dp0.."
call node_modules\.bin\electron-builder.cmd --win nsis
exit /b %ERRORLEVEL%
