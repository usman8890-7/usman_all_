#!/bin/bash
# Database restore script for RSC Solid Strategy

if [ -z "$1" ]; then
  # If no file specified, find the latest backup
  LATEST_BACKUP=$(ls -t /home/ubuntu/app/data/backups/backup_* 2>/dev/null | head -n 1)
  if [ -z "$LATEST_BACKUP" ]; then
    echo "No backups found in /home/ubuntu/app/data/backups/"
    exit 1
  fi
  BACKUP_FILE=$LATEST_BACKUP
else
  BACKUP_FILE=$1
fi

echo "Restoring database from: $BACKUP_FILE"

# Terminate active connections to the database to prevent "database is being accessed by other users" error
docker exec -e PGPASSWORD=enterprise_password_change_me rsc_postgres psql -U trading_admin -d postgres -c "SELECT pg_terminate_backend(pg_stat_activity.pid) FROM pg_stat_activity WHERE pg_stat_activity.datname = 'smc_trading' AND pid <> pg_backend_pid();"

# Drop and recreate database for a clean restoration
echo "Recreating database smc_trading..."
docker exec -e PGPASSWORD=enterprise_password_change_me rsc_postgres dropdb -U trading_admin --if-exists smc_trading
docker exec -e PGPASSWORD=enterprise_password_change_me rsc_postgres createdb -U trading_admin -O trading_admin smc_trading

# Restore SQL data
echo "Restoring data..."
if [[ "$BACKUP_FILE" == *.gz ]]; then
  gunzip -c "$BACKUP_FILE" | docker exec -i rsc_postgres psql -U trading_admin -d smc_trading
else
  cat "$BACKUP_FILE" | docker exec -i rsc_postgres psql -U trading_admin -d smc_trading
fi

echo "Database restore completed successfully!"
