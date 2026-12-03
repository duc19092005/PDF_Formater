@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [Loi] Chua tim thay Node.js. Hay cai dat Node.js LTS truoc khi chay.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Dang cai dat cac goi phu thuoc...
  call npm install
  if errorlevel 1 (
    echo [Loi] npm install that bai.
    pause
    exit /b 1
  )
)

echo Dang khoi dong PDF Formatter tai http://localhost:5173 ...
call npm run dev
