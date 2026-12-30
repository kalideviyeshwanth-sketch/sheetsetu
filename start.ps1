$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting SheetSetu Backend (FastAPI :8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 2
Write-Host "Starting SheetSetu Frontend (Vite :5173)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm.cmd run dev"

Write-Host "Open http://localhost:5173 in your browser." -ForegroundColor Yellow
