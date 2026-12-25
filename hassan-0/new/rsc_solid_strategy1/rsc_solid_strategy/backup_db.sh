#!/bin/bash
# Database backup script
mkdir -p /home/ubuntu/app/data/backups
# Dump and compress database excluding heavy cached data tables
docker exec -e PGPASSWORD=enterprise_password_change_me rsc_postgres pg_dump -U trading_admin -d smc_trading \
  --exclude-table-data=background_jobs \
  --exclude-table-data=backtest_runs \
  --exclude-table-data=candle_store \
  | gzip > /home/ubuntu/app/data/backups/backup_$(date +%Y%m%d_%H%M%S).sql.gz
# Delete backups older than 7 days
find /home/ubuntu/app/data/backups/ -name 'backup_*.sql.gz' -type f -mtime +7 -exec rm -f {} \;
find /home/ubuntu/app/data/backups/ -name 'backup_*.sql' -type f -mtime +7 -exec rm -f {} \;
