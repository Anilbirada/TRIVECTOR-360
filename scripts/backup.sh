#!/usr/bin/env bash
# Trivector 360 - Database Backup Script
set -e

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
FILENAME="$BACKUP_DIR/trivector360_backup_$TIMESTAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "Creating compressed backup to $FILENAME..."
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U "${POSTGRES_USER:-trivector}" "${POSTGRES_DB:-trivector360}" | gzip > "$FILENAME"

echo "Backup completed successfully! Size: $(du -h "$FILENAME" | cut -f1)"

# Retain only last 14 daily backups
find "$BACKUP_DIR" -type f -name "trivector360_backup_*.sql.gz" -mtime +14 -delete
echo "Old backups pruned (>14 days)."
