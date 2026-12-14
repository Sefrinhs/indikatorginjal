@echo off
setlocal enabledelayedexpansion
title Kidney Disease Indicator Classification - Runner
echo ========================================================
echo   NephroAI: Kidney Disease Indicator Classification
echo   NHANES 2021-2023 Tri-Model ML + 3D Scientific UI
echo ========================================================
echo.

for /f "usebackq delims=" %%P in (`"%~dp0backend\.venv\Scripts\python.exe" -c "import sys; sys.path.insert(0, r'%~dp0backend'); from main import resolve_backend_port; print(resolve_backend_port(8000))"`) do set BACKEND_PORT=%%P

if "%BACKEND_PORT%"=="" set BACKEND_PORT=8000
if not "%BACKEND_PORT%"=="8000" (
    echo [INFO] Port 8000 sedang dipakai proses lain. Backend dialihkan ke port %BACKEND_PORT%.
)

set BACKEND_API_URL=http://127.0.0.1:%BACKEND_PORT%

echo [1/2] Menjalankan Backend FastAPI (Port %BACKEND_PORT%)...
start "NephroAI Backend (FastAPI)" cmd /k "cd /d %~dp0backend && .venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port %BACKEND_PORT% --reload"

echo [2/2] Menjalankan Frontend Next.js (BACKEND_API_URL=%BACKEND_API_URL%)...
start "NephroAI Frontend (Next.js)" cmd /k "cd /d %~dp0frontend && set BACKEND_API_URL=%BACKEND_API_URL% && npm run dev"

echo.
echo ========================================================
echo   Layanan berhasil diluncurkan!
echo   Frontend : http://localhost:3000 (atau http://localhost:3001)
echo   Backend  : %BACKEND_API_URL%/api/health
echo   API Docs : %BACKEND_API_URL%/docs
echo ========================================================
pause
