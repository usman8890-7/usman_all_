# Auto Backup script for Windows PC to VPS
# Runs database backup on VPS, downloads it locally, and cleans up older local backups.

$VPS_HOST = "84.235.255.107"
$VPS_USER = "ubuntu"
$KEY_FILE = "$PSScriptRoot\vps_key.pem"
$LOCAL_BACKUP_DIR = "$PSScriptRoot\backups_auto"

# Ensure local backup directory exists
if (-not (Test-Path $LOCAL_BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $LOCAL_BACKUP_DIR | Out-Null
}

$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE_NAME = "backup_$TIMESTAMP.sql.gz"
$REMOTE_BACKUP_PATH = "/home/ubuntu/app/data/backups/$BACKUP_FILE_NAME"

Write-Host "=== Starting Auto Backup from VPS ($VPS_HOST) ===" -ForegroundColor Cyan

# Step 1: Run pg_dump on VPS to generate a fresh database backup (excluding raw candle_store)
Write-Host "[1/3] Triggering database dump on remote VPS..." -ForegroundColor Yellow
$SSH_COMMAND = "docker exec -e PGPASSWORD=enterprise_password_change_me rsc_postgres pg_dump -U trading_admin -d smc_trading --exclude-table-data=candle_store --exclude-table-data=background_jobs | gzip > $REMOTE_BACKUP_PATH"
ssh -o StrictHostKeyChecking=no -i "$KEY_FILE" "$VPS_USER`@$VPS_HOST" $SSH_COMMAND

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to generate database dump on VPS!"
    exit 1
}

# Step 2: Download the backup file and the .env file locally
Write-Host "[2/3] Downloading backup files to local PC..." -ForegroundColor Yellow
scp -o StrictHostKeyChecking=no -i "$KEY_FILE" "$VPS_USER`@$VPS_HOST`:$REMOTE_BACKUP_PATH" "$LOCAL_BACKUP_DIR\$BACKUP_FILE_NAME"
scp -o StrictHostKeyChecking=no -i "$KEY_FILE" "$VPS_USER`@$VPS_HOST`:/home/ubuntu/app/.env" "$LOCAL_BACKUP_DIR\.env_latest"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to download backup files!"
    exit 1
}

Write-Host "Backup saved to: $LOCAL_BACKUP_DIR\$BACKUP_FILE_NAME" -ForegroundColor Green

# Step 3: Cleanup temporary backup file on VPS to save disk space there
Write-Host "[3/3] Cleaning up temporary backup file on VPS..." -ForegroundColor Yellow
ssh -o StrictHostKeyChecking=no -i "$KEY_FILE" "$VPS_USER`@$VPS_HOST" "rm -f $REMOTE_BACKUP_PATH"

# Cleanup local backup files older than 3 days
Get-ChildItem -Path $LOCAL_BACKUP_DIR -Filter "backup_*.sql.gz" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-3) } | Remove-Item -Force

Write-Host "=== Backup Process Completed Successfully! ===" -ForegroundColor Green
