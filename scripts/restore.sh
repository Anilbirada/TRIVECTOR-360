#!/usr/bin/env bash
# Trivector 360 - Database Restore Script
set -e

if [ -z "$1" ]; then
  echo "Usage: ./scripts/restore.sh <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Error: Backup file $BACKUP_FILE does not exist!"
  exit 1
fi

echo "WARNING: Restoring will overwrite existing data in ${POSTGRES_DB:-trivector360}."
read -p "Are you sure you want to proceed? (yes/no): " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Restore aborted."
  exit 0
fi

echo "Restoring database from $BACKUP_FILE..."
gunzip -c "$BACKUP_FILE" | docker compose -f docker-compose.prod.yml exec -T db psql -U "${POSTGRES_USER:-trivector}" -d "${POSTGRES_DB:-trivector360}"

echo "Database restored successfully!"
