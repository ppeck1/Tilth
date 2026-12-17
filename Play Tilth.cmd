@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 or newer to run this game.
  pause
  exit /b 1
)
node -e "fetch('http://127.0.0.1:5176/',{signal:AbortSignal.timeout(1250)}).then(r=>r.text()).then(s=>process.exit(s.includes('Tilth: The Garden We Keep')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" http://127.0.0.1:5176/
  exit /b 0
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Keep this window open while playing Tilth.
call npm.cmd start -- --open
if not errorlevel 1 exit /b 0
:failed
echo Tilth could not start. Check the message above.
pause
exit /b 1
