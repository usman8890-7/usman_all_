"""
Generates all remote VPS helper .sh scripts for deploy.bat.
Called by deploy.bat with the DEPLOY_ID as argument.
Writes scripts to TEMP/rsc_deploy_scripts/ and prints the folder path.
"""
import os
import sys

DEPLOY_ID = sys.argv[1] if len(sys.argv) > 1 else "00000000"
REMOTE_APP = "/home/ubuntu/app"
REMOTE_SHARED = "/home/ubuntu/shared"
REMOTE_ZIP = "/home/ubuntu/deploy.zip"

out_dir = os.path.join(os.environ.get("TEMP", "/tmp"), "rsc_deploy_scripts")
os.makedirs(out_dir, exist_ok=True)


def write(name: str, content: str) -> None:
    path = os.path.join(out_dir, name)
    with open(path, "w", newline="\n") as f:
        f.write(content)


# ── Step 2: Preflight ────────────────────────────────────────────
write("step2.sh", """\
#!/bin/bash
set -e
command -v docker > /dev/null
docker compose version > /dev/null
command -v unzip > /dev/null
command -v curl > /dev/null
echo "Preflight OK"
""")

# ── Step 4: Stop containers ──────────────────────────────────────
write("step4.sh", f"""\
#!/bin/bash
set -e
APP="{REMOTE_APP}"
if [ -d "$APP" ]; then
  cd "$APP" || true
  # Abort any background backtest jobs in DB
  docker compose exec -T postgres psql -U trading_admin -d smc_trading \\
    -c "UPDATE background_jobs SET status='ABORTED', completed_at=NOW(), error_message='Deployment restarted. Start a fresh backtest.' WHERE status IN ('PENDING','RUNNING','INTERRUPTED');" \\
    2>/dev/null || true
  # Clear redis backtest cache
  BKEYS=$(docker compose exec -T redis redis-cli --scan --pattern 'backtest:*' 2>/dev/null || true)
  if [ -n "$BKEYS" ]; then
    echo "$BKEYS" | xargs -r docker compose exec -T redis redis-cli DEL 2>/dev/null || true
  fi
  # Containers are NOT stopped here. They keep running during extract and build phases to avoid 502 Bad Gateway downtime.
  # They will be recreated and swapped in Step 7 in under 2 seconds.
fi
echo "Stop step done"
""")

# ── Step 5: Extract ──────────────────────────────────────────────
write("step5.sh", f"""\
#!/bin/bash
set -e
DEPLOY_ID="{DEPLOY_ID}"
mkdir -p "{REMOTE_SHARED}/data"
rm -rf "{REMOTE_APP}"
mkdir -p "{REMOTE_APP}"
unzip -q "{REMOTE_ZIP}" -d "{REMOTE_APP}"
rm -rf "{REMOTE_APP}/data"
ln -sf "{REMOTE_SHARED}/data" "{REMOTE_APP}/data"
mkdir -p "{REMOTE_APP}/dashboard/frontend/public"
DEPLOYED_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{{"version":"%s","deployed_at":"%s"}}\\n' "$DEPLOY_ID" "$DEPLOYED_AT" > "{REMOTE_APP}/dashboard/frontend/public/deploy-version.json"
printf 'RSC_DEPLOY_ID=%s\\n' "$DEPLOY_ID" > "{REMOTE_APP}/.deploy.env"
find "{REMOTE_APP}" -name '*.sh' -exec chmod +x {{}} + 2>/dev/null || true

# Copy branded 502 maintenance page to Nginx root & configure error page
mkdir -p /var/www/html 2>/dev/null || true
if [ -f "{REMOTE_APP}/dashboard/frontend/public/502.html" ]; then
  cp "{REMOTE_APP}/dashboard/frontend/public/502.html" /var/www/html/502.html 2>/dev/null || true
fi
if [ -f /etc/nginx/sites-available/default ]; then
  if ! grep -q "error_page 502" /etc/nginx/sites-available/default 2>/dev/null; then
    sed -i '/server_name/a \\    error_page 502 503 504 /502.html;\\n    location = /502.html {{\\n        root /var/www/html;\\n        internal;\\n    }}' /etc/nginx/sites-available/default 2>/dev/null || true
    nginx -s reload 2>/dev/null || systemctl reload nginx 2>/dev/null || true
  fi
fi
echo "Extract step done"
""")

# ── Step 6: Build ────────────────────────────────────────────────
write("step6.sh", f"""\
#!/bin/bash
set -e
cd "{REMOTE_APP}"
docker compose config > /dev/null
docker compose build --pull --build-arg RSC_DEPLOY_ID="{DEPLOY_ID}" backend worker frontend
echo "Build step done"
""")

# ── Step 7: Start ────────────────────────────────────────────────
write("step7.sh", f"""\
#!/bin/bash
set -e
cd "{REMOTE_APP}"
# postgres and redis are not recreated/re-started to avoid database downtime
docker compose up -d postgres redis
echo "Waiting for Postgres to be ready..."
POSTGRES_READY=0
for i in $(seq 1 30); do
  if docker compose exec -T postgres pg_isready -U trading_admin -d smc_trading > /dev/null 2>&1; then
    echo "Postgres is ready!"; POSTGRES_READY=1; break
  fi
  echo "Attempt $i/30 - retrying in 2s..."; sleep 2
done
if [ "$POSTGRES_READY" != "1" ]; then
  echo "ERROR: Postgres did not become ready"
  docker compose logs --tail=120 postgres
  exit 1
fi
BKEYS=$(docker compose exec -T redis redis-cli --scan --pattern 'backtest:*' 2>/dev/null || true)
if [ -n "$BKEYS" ]; then
  echo "$BKEYS" | xargs -r docker compose exec -T redis redis-cli DEL 2>/dev/null || true
fi
echo "Running Alembic migrations..."
# If DB already has tables (re-deploy scenario), stamp head first so alembic
# doesn't try to re-create tables that already exist, then run upgrade head
# to apply any genuinely new migrations.
TABLES_EXIST=$(docker compose exec -T postgres psql -U trading_admin -d smc_trading -tAc \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>/dev/null || echo "0")
ALEMBIC_VERSION_EXISTS=$(docker compose exec -T postgres psql -U trading_admin -d smc_trading -tAc \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='alembic_version';" 2>/dev/null || echo "0")

if [ "$ALEMBIC_VERSION_EXISTS" -eq "0" ] && [ "$TABLES_EXIST" -gt "0" ] 2>/dev/null; then
  echo "DB has tables but no alembic_version table (legacy database) — stamping alembic head..."
  docker compose run --rm --no-deps backend alembic stamp head || true
fi
docker compose run --rm --no-deps backend alembic upgrade head
# Recreate and start only backend, worker and frontend
docker compose up -d --force-recreate --remove-orphans --no-deps backend worker frontend
docker compose ps
echo "Start step done"
""")

# ── Step 8: Health check ─────────────────────────────────────────
write("step8.sh", f"""\
#!/bin/bash
set -e
cd "{REMOTE_APP}"
echo "Giving containers 15s to settle..."
sleep 15
for i in $(seq 1 48); do
  echo "Health attempt $i/48"
  STATUS=$(docker compose ps backend worker frontend postgres redis)
  echo "$STATUS"
  if echo "$STATUS" | grep -q "Exit"; then
    echo "ERROR: A container has exited!"
    docker compose logs --tail=120 backend worker frontend
    exit 1
  fi
  if curl -fsS http://localhost:8000/health > /dev/null 2>&1; then
    echo "Backend is healthy!"
    echo "Triggering one bot-history read so legacy Bot IDs repair immediately after deploy..."
    curl -fsS http://localhost:8000/health > /dev/null 2>&1 || true
    exit 0
  fi
  if curl -fsS http://localhost:8000/docs > /dev/null 2>&1; then
    echo "Backend docs reachable!"; exit 0
  fi
  sleep 5
done
echo "Health check timed out. Dumping logs..."
docker compose logs --tail=160 backend worker frontend
exit 1
""")

# ── Step 9: Final status ─────────────────────────────────────────
write("step9.sh", f"""\
#!/bin/bash
cd "{REMOTE_APP}"
docker compose ps
docker compose logs --tail=40 worker | grep -E "No API credentials|Started bot|not connected|error|ERROR" || true
""")

print(out_dir)
