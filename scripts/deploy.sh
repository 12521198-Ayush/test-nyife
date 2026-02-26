#!/bin/bash
# ══════════════════════════════════════════════════════════════════
# Nyife Platform — Docker Deployment Script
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

echo ""
echo -e "${BLUE}══════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   Nyife Platform — Docker Deployment${NC}"
echo -e "${BLUE}══════════════════════════════════════════════════${NC}"
echo ""

# ── 1. Check prerequisites ──────────────────────────────────────
info "Checking prerequisites..."

if ! command -v docker &> /dev/null; then
  err "Docker is not installed. Please install Docker Desktop first."
  exit 1
fi

if ! docker info &> /dev/null 2>&1; then
  err "Docker is not running. Please start Docker Desktop."
  exit 1
fi

log "Docker is available"

# ── 2. Check .env exists ────────────────────────────────────────
if [ ! -f "$ROOT_DIR/.env" ]; then
  warn ".env file not found. Copying from .env.example..."
  if [ -f "$ROOT_DIR/.env.example" ]; then
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
    log "Created .env from .env.example"
  else
    err "No .env or .env.example found!"
    exit 1
  fi
fi

log ".env file ready"

# ── 3. Build & Start Infrastructure ────────────────────────────
info "Starting infrastructure (MySQL, Redis, Kafka)..."
docker compose up -d mysql redis zookeeper kafka

info "Waiting for infrastructure to be healthy..."
echo -n "  MySQL"
until docker compose exec -T mysql mysqladmin ping -h localhost -u root -proot_secret &> /dev/null 2>&1; do
  echo -n "."
  sleep 2
done
echo " ✓"

echo -n "  Redis"
until docker compose exec -T redis redis-cli ping &> /dev/null 2>&1; do
  echo -n "."
  sleep 1
done
echo " ✓"

echo -n "  Kafka"
sleep 10  # Kafka takes longer to initialise
until docker compose exec -T kafka kafka-broker-api-versions --bootstrap-server localhost:9092 &> /dev/null 2>&1; do
  echo -n "."
  sleep 3
done
echo " ✓"

log "Infrastructure is healthy"

# ── 4. Build all services ───────────────────────────────────────
info "Building all microservices and frontend (this may take a few minutes)..."
docker compose build --parallel 2>&1 | tail -5

log "Build complete"

# ── 5. Start all services ──────────────────────────────────────
info "Starting all services..."
docker compose up -d

echo ""
info "Waiting for services to stabilize..."
sleep 10

# ── 6. Health check ─────────────────────────────────────────────
info "Running health checks..."

HEALTHY=true
check_service() {
  local name=$1
  local url=$2
  if curl -sf "$url" > /dev/null 2>&1; then
    echo -e "  ${GREEN}✓${NC} $name"
  else
    echo -e "  ${RED}✗${NC} $name (not responding yet)"
    HEALTHY=false
  fi
}

check_service "API Gateway" "http://localhost:3000/health"
check_service "Frontend"    "http://localhost:80"

echo ""

# ── 7. Print Summary ────────────────────────────────────────────
echo -e "${GREEN}══════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   🎉 Nyife Platform Deployed!${NC}"
echo -e "${GREEN}══════════════════════════════════════════════════${NC}"
echo ""
echo "  🌐 Frontend:     http://localhost"
echo "  🔌 API Gateway:  http://localhost:3000"
echo "  📡 Health:       http://localhost:3000/health"
echo ""
echo "  Infrastructure:"
echo "  📦 MySQL:        localhost:3306"
echo "  📦 Redis:        localhost:6379"
echo "  📦 Kafka:        localhost:9092"
echo ""
echo "  Commands:"
echo "  📋 Logs:         docker compose logs -f [service-name]"
echo "  🔄 Restart:      docker compose restart [service-name]"
echo "  🛑 Stop:         docker compose down"
echo "  🗑️  Clean:        docker compose down -v (removes data)"
echo ""

if [ "$HEALTHY" = false ]; then
  warn "Some services may still be starting. Run 'docker compose ps' to check status."
  warn "Run 'docker compose logs -f' to see logs."
fi
