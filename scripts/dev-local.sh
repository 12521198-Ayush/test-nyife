#!/bin/bash
# ══════════════════════════════════════════════════════════════════
# Nyife Platform — Local Development Start
# Starts infrastructure in Docker + services natively + frontend dev
# ══════════════════════════════════════════════════════════════════
set -e

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${GREEN}[✓]${NC} $1"; }
info() { echo -e "${BLUE}[ℹ]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; }

PIDS=()

cleanup() {
  echo ""
  echo -e "${YELLOW}🛑 Stopping all services...${NC}"
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null
  echo -e "${GREEN}✅ All services stopped${NC}"
  echo ""
  echo "Infrastructure (Docker) is still running."
  echo "Run 'docker compose stop mysql redis kafka zookeeper' to stop it."
  exit 0
}

trap cleanup SIGINT SIGTERM

echo ""
echo -e "${BLUE}══════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   Nyife Platform — Development Mode${NC}"
echo -e "${BLUE}══════════════════════════════════════════════════${NC}"
echo ""

# ── 1. Check .env ───────────────────────────────────────────────
if [ ! -f "$ROOT_DIR/.env" ]; then
  warn "No .env found. Creating with localhost defaults..."
  cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
  # Override hosts for local development (not Docker)
  cat >> "$ROOT_DIR/.env" <<'EOF'

# ── Local dev overrides ──
DB_HOST=localhost
REDIS_HOST=localhost
KAFKA_BROKERS=localhost:9092
EOF
  log "Created .env with local dev overrides"
fi

# Source .env
set -a
source "$ROOT_DIR/.env"
set +a

# Override for local dev (services run on localhost, not Docker names)
export DB_HOST=localhost
export REDIS_HOST=localhost
export KAFKA_BROKERS=localhost:9092
export CORS_ORIGIN="http://localhost:5173,http://localhost:3000"
export NODE_ENV=development

# ── 2. Start infrastructure via Docker ──────────────────────────
info "Starting infrastructure (MySQL, Redis, Kafka) via Docker..."
docker compose up -d mysql redis zookeeper kafka 2>&1 | grep -v "^$" || true

info "Waiting for infrastructure..."
echo -n "  MySQL"
for i in $(seq 1 30); do
  if docker compose exec -T mysql mysqladmin ping -h localhost -u root -proot_secret &> /dev/null 2>&1; then
    echo " ✓"
    break
  fi
  echo -n "."
  sleep 2
  if [ "$i" -eq 30 ]; then echo " timeout"; err "MySQL failed to start"; exit 1; fi
done

echo -n "  Redis"
for i in $(seq 1 15); do
  if docker compose exec -T redis redis-cli ping &> /dev/null 2>&1; then
    echo " ✓"
    break
  fi
  echo -n "."
  sleep 1
done

echo -n "  Kafka"
sleep 5
for i in $(seq 1 20); do
  if docker compose exec -T kafka kafka-broker-api-versions --bootstrap-server localhost:9092 &> /dev/null 2>&1; then
    echo " ✓"
    break
  fi
  echo -n "."
  sleep 3
done

log "Infrastructure is ready"

# ── 3. Install deps if needed ───────────────────────────────────
if [ ! -d "$ROOT_DIR/shared/node_modules" ]; then
  info "Installing shared dependencies..."
  cd "$ROOT_DIR/shared" && npm install
fi

SERVICES=(
  "api-gateway:3000"
  "auth-service:3001"
  "user-service:3002"
  "organization-service:3003"
  "subscription-service:3004"
  "wallet-service:3005"
  "payment-service:3006"
  "contact-service:3007"
  "whatsapp-service:3008"
  "template-service:3009"
  "message-service:3010"
  "chat-service:3011"
  "campaign-service:3012"
  "automation-service:3013"
  "notification-service:3014"
  "support-service:3015"
  "analytics-service:3016"
  "admin-service:3017"
)

for entry in "${SERVICES[@]}"; do
  svc="${entry%%:*}"
  svc_dir="$ROOT_DIR/services/$svc"
  if [ ! -d "$svc_dir/node_modules" ]; then
    info "Installing $svc dependencies..."
    cd "$svc_dir" && npm install
  fi
done

# ── 4. Run database migrations ──────────────────────────────────
info "Running database migrations..."
DB_SERVICES=(
  "auth-service:nyife_auth"
  "user-service:nyife_user"
  "organization-service:nyife_organization"
  "subscription-service:nyife_subscription"
  "wallet-service:nyife_wallet"
  "payment-service:nyife_payment"
  "contact-service:nyife_contact"
  "whatsapp-service:nyife_whatsapp"
  "template-service:nyife_template"
  "message-service:nyife_message"
  "chat-service:nyife_chat"
  "campaign-service:nyife_campaign"
  "automation-service:nyife_automation"
  "notification-service:nyife_notification"
  "support-service:nyife_support"
  "analytics-service:nyife_analytics"
  "admin-service:nyife_admin"
)

for entry in "${DB_SERVICES[@]}"; do
  svc="${entry%%:*}"
  db="${entry##*:}"
  svc_dir="$ROOT_DIR/services/$svc"
  if [ -f "$svc_dir/.sequelizerc" ] || [ -d "$svc_dir/src/migrations" ]; then
    cd "$svc_dir"
    DB_NAME=$db npx sequelize-cli db:migrate 2>/dev/null || true
  fi
done

log "Migrations complete"

# ── 5. Start all backend services ───────────────────────────────
info "Starting 18 backend services..."
echo ""

for entry in "${SERVICES[@]}"; do
  svc="${entry%%:*}"
  port="${entry##*:}"
  svc_dir="$ROOT_DIR/services/$svc"

  # Set DB_NAME for the service
  db_name="nyife_$(echo "$svc" | sed 's/-service//' | sed 's/-/_/g')"

  echo -e "  ▶️  ${GREEN}$svc${NC} → port $port"
  cd "$svc_dir"
  DB_NAME="$db_name" PORT="$port" node src/server.js &
  PIDS+=($!)
  sleep 0.3
done

echo ""
log "All 18 backend services started"

# ── 6. Start frontend dev server ────────────────────────────────
info "Starting frontend dev server..."
cd "$ROOT_DIR/frontend"
if [ ! -d "node_modules" ]; then
  npm install
fi

npx vite --port 5173 --host &
PIDS+=($!)

echo ""
echo -e "${GREEN}══════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   🎉 Nyife Platform Running (Dev Mode)${NC}"
echo -e "${GREEN}══════════════════════════════════════════════════${NC}"
echo ""
echo "  🌐 Frontend:     http://localhost:5173"
echo "  🔌 API Gateway:  http://localhost:3000"
echo "  📡 Health:       http://localhost:3000/health"
echo ""
echo "  Press Ctrl+C to stop all services"
echo ""

wait
