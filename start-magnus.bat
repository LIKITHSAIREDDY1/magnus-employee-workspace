@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto python
py -3 server.py --open
if errorlevel 1 goto failed
exit /b
:python
where python >nul 2>nul
if errorlevel 1 goto missing
python server.py --open
if errorlevel 1 goto failed
exit /b
:missing
echo Python 3.10 or newer is required. Install Python from python.org, then try again.
pause
exit /b 1
:failed
echo.
echo Magnus could not start. Check the error above and the Python version.
pause
exit /b 1
