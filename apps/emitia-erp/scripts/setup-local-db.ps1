# Setup local PostgreSQL for EMITIA ERP development
$ErrorActionPreference = "Stop"

Write-Host "== EMITIA ERP - Setup DB local ==" -ForegroundColor Cyan

$containerName = "emitia-postgres"
$image = "postgres:16-alpine"
$dbName = "emitia"
$dbUser = "emitia"
$dbPass = "emitia_dev"
$port = 5432

function Test-Docker {
  try {
    docker info | Out-Null
    return $true
  } catch {
    return $false
  }
}

if (-not (Test-Docker)) {
  Write-Host "Docker no está disponible. Instalá Docker Desktop y volvé a ejecutar npm run db:local" -ForegroundColor Red
  exit 1
}

$existing = docker ps -a --filter "name=$containerName" --format "{{.Names}}"
if ($existing -eq $containerName) {
  Write-Host "Contenedor $containerName ya existe. Iniciando..." -ForegroundColor Yellow
  docker start $containerName | Out-Null
} else {
  Write-Host "Creando contenedor PostgreSQL..." -ForegroundColor Green
  docker run -d `
    --name $containerName `
    -e POSTGRES_DB=$dbName `
    -e POSTGRES_USER=$dbUser `
    -e POSTGRES_PASSWORD=$dbPass `
    -p "${port}:5432" `
    $image | Out-Null
}

Write-Host "Esperando PostgreSQL..." -ForegroundColor Yellow
Start-Sleep -Seconds 4

$databaseUrl = "postgresql://${dbUser}:${dbPass}@localhost:${port}/${dbName}?connect_timeout=15"
Write-Host "DATABASE_URL=$databaseUrl" -ForegroundColor Green

if (-not (Test-Path ".env.local")) {
  Copy-Item ".env.example" ".env.local"
}

(Get-Content ".env.local") |
  ForEach-Object {
    if ($_ -match '^DATABASE_URL=') {
      "DATABASE_URL=$databaseUrl"
    } else {
      $_
    }
  } | Set-Content ".env.local"

Write-Host "Ejecutá: npx prisma migrate deploy && npx prisma db seed" -ForegroundColor Cyan
Write-Host "Listo." -ForegroundColor Green
