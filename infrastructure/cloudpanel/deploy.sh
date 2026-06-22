#!/usr/bin/env bash
# EMITIA Ecosystem — deploy en Ubuntu 24.04 + CloudPanel + PM2
# Uso: ./deploy.sh [branch]
# Variables de entorno requeridas (o en /home/cloudpanel/.emitia-deploy.env):
#   EMITIA_APP_DIR, EMITIA_NODE_VERSION, EMITIA_PM2_APP

set -euo pipefail

BRANCH="${1:-main}"
APP_DIR="${EMITIA_APP_DIR:-/home/cloudpanel/htdocs/emitia.com.ar/EMITIA-ECOSYSTEM}"
NODE_VERSION="${EMITIA_NODE_VERSION:-20}"
PM2_APP="${EMITIA_PM2_APP:-emitia-erp}"
ENV_FILE="${EMITIA_ENV_FILE:-$APP_DIR/apps/emitia-erp/.env}"
LOG_DIR="/var/log/emitia"
DEPLOY_USER="${SUDO_USER:-cloudpanel}"

if [[ -f /home/cloudpanel/.emitia-deploy.env ]]; then
  # shellcheck disable=SC1091
  source /home/cloudpanel/.emitia-deploy.env
fi

log() { echo "[$(date -Iseconds)] $*"; }
die() { log "ERROR: $*"; exit 1; }

[[ -d "$APP_DIR" ]] || die "Directorio de app no encontrado: $APP_DIR"
[[ -f "$ENV_FILE" ]] || die "Archivo .env no encontrado: $ENV_FILE"

mkdir -p "$LOG_DIR"
chown "$DEPLOY_USER:$DEPLOY_USER" "$LOG_DIR" 2>/dev/null || true

log "=== EMITIA deploy — rama $BRANCH ==="

# Node via nvm (CloudPanel suele instalarlo en el home del site user)
export NVM_DIR="${NVM_DIR:-/home/$DEPLOY_USER/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$NVM_DIR/nvm.sh"
  nvm use "$NODE_VERSION" || nvm install "$NODE_VERSION"
else
  log "nvm no encontrado; usando node del PATH: $(command -v node || echo 'N/A')"
fi

# pnpm global si no está
if ! command -v pnpm &>/dev/null; then
  log "Instalando pnpm..."
  npm install -g pnpm@9.15.0
fi

cd "$APP_DIR"

log "Git fetch + checkout $BRANCH"
git fetch origin
git checkout "$BRANCH"
git pull origin "$BRANCH"

log "Dependencias (pnpm install --frozen-lockfile)"
pnpm install --frozen-lockfile

log "Prisma generate + migrate deploy"
pnpm --filter emitia-erp exec prisma generate
pnpm --filter emitia-erp exec prisma migrate deploy

log "Build producción"
pnpm build

ERP_DIR="$APP_DIR/apps/emitia-erp"
cd "$ERP_DIR"

log "PM2 reload ($PM2_APP)"
if pm2 describe "$PM2_APP" &>/dev/null; then
  pm2 reload ecosystem.config.cjs --only "$PM2_APP" --update-env
else
  pm2 start ecosystem.config.cjs --only "$PM2_APP"
fi

pm2 save

# Queue worker Laravel (opcional)
QUEUE_DIR="$APP_DIR/services/queue-worker"
if [[ -f "$QUEUE_DIR/artisan" ]]; then
  log "Reiniciando queue worker Laravel"
  cd "$QUEUE_DIR"
  composer install --no-dev --optimize-autoloader --no-interaction
  php artisan config:cache
  php artisan queue:restart
  pm2 reload ecosystem.config.cjs --only emitia-queue 2>/dev/null || true
fi

# Reverb (opcional)
REVERB_DIR="$APP_DIR/services/realtime"
if [[ -f "$REVERB_DIR/artisan" ]]; then
  log "Reiniciando Laravel Reverb"
  cd "$REVERB_DIR"
  composer install --no-dev --optimize-autoloader --no-interaction
  pm2 reload ecosystem.config.cjs --only emitia-reverb 2>/dev/null || true
fi

log "Health check"
sleep 3
curl -fsS "http://127.0.0.1:3000/api/health/db" >/dev/null \
  || log "WARN: health check falló — revisar logs PM2"

log "=== Deploy completado ==="
