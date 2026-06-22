#!/usr/bin/env bash
# EMITIA — backup diario PostgreSQL → S3 (cron: 0 3 * * *)
# Variables requeridas (o en /etc/emitia/backup.env):
#   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
#   AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION
#   S3_BUCKET, S3_PREFIX (opcional, default: backups/postgres)

set -euo pipefail

ENV_FILE="${EMITIA_BACKUP_ENV:-/etc/emitia/backup.env}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DATE_PREFIX="$(date +%Y/%m/%d)"
S3_PREFIX="${S3_PREFIX:-backups/postgres}"
TMP_DIR="${TMPDIR:-/tmp}/emitia-backup-$$"
DUMP_FILE="emitia_${TIMESTAMP}.sql.gz"
LOCAL_PATH="$TMP_DIR/$DUMP_FILE"

if [[ -f "$ENV_FILE" ]]; then
  # shellcheck disable=SC1091
  source "$ENV_FILE"
fi

: "${PGHOST:?PGHOST requerido}"
: "${PGUSER:?PGUSER requerido}"
: "${PGPASSWORD:?PGPASSWORD requerido}"
: "${PGDATABASE:?PGDATABASE requerido}"
: "${S3_BUCKET:?S3_BUCKET requerido}"
: "${AWS_DEFAULT_REGION:?AWS_DEFAULT_REGION requerido}"

PGPORT="${PGPORT:-5432}"

log() { echo "[$(date -Iseconds)] $*"; }
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

mkdir -p "$TMP_DIR"
chmod 700 "$TMP_DIR"

log "Iniciando pg_dump de $PGDATABASE@$PGHOST"

export PGPASSWORD
pg_dump \
  --host="$PGHOST" \
  --port="$PGPORT" \
  --username="$PGUSER" \
  --dbname="$PGDATABASE" \
  --format=plain \
  --no-owner \
  --no-acl \
  | gzip -9 > "$LOCAL_PATH"

SIZE=$(stat -c%s "$LOCAL_PATH" 2>/dev/null || stat -f%z "$LOCAL_PATH")
log "Dump generado: $DUMP_FILE ($SIZE bytes)"

S3_KEY="${S3_PREFIX}/${DATE_PREFIX}/${DUMP_FILE}"

if command -v aws &>/dev/null; then
  aws s3 cp "$LOCAL_PATH" "s3://${S3_BUCKET}/${S3_KEY}" \
    --storage-class STANDARD_IA \
    --sse AES256
else
  die() { log "ERROR: $*"; exit 1; }
  die "AWS CLI no instalado"
fi

log "Subido a s3://${S3_BUCKET}/${S3_KEY}"

# Rotación local de objetos antiguos en S3
CUTOFF=$(date -d "-${RETENTION_DAYS} days" +%Y-%m-%d 2>/dev/null || date -v-"${RETENTION_DAYS}"d +%Y-%m-%d)

log "Eliminando backups anteriores a $CUTOFF (retención ${RETENTION_DAYS} días)"
aws s3 ls "s3://${S3_BUCKET}/${S3_PREFIX}/" --recursive \
  | awk -v cutoff="$CUTOFF" '$1 < cutoff { print $4 }' \
  | while read -r key; do
      [[ -n "$key" ]] && aws s3 rm "s3://${S3_BUCKET}/${key}" || true
    done

log "Backup completado"
