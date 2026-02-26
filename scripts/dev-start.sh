#!/bin/bash
# Start all services in development mode
set -e

SERVICES=(
  "services/api-gateway:3000"
  "services/auth-service:3001"
  "services/user-service:3002"
  "services/organization-service:3003"
  "services/subscription-service:3004"
  "services/wallet-service:3005"
  "services/payment-service:3006"
  "services/contact-service:3007"
  "services/whatsapp-service:3008"
  "services/template-service:3009"
  "services/message-service:3010"
  "services/chat-service:3011"
  "services/campaign-service:3012"
  "services/automation-service:3013"
  "services/notification-service:3014"
  "services/support-service:3015"
  "services/analytics-service:3016"
  "services/admin-service:3017"
)

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PIDS=()

cleanup() {
  echo ""
  echo "🛑 Stopping all services..."
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait
  echo "✅ All services stopped"
  exit 0
}

trap cleanup SIGINT SIGTERM

# Load root .env if exists
if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  source "$ROOT_DIR/.env"
  set +a
fi

echo "🚀 Starting Nyife services..."
echo ""

for entry in "${SERVICES[@]}"; do
  svc="${entry%%:*}"
  port="${entry##*:}"
  name="$(basename "$svc")"
  
  echo "  ▶️  Starting $name on port $port"
  cd "$ROOT_DIR/$svc"
  PORT=$port node src/server.js &
  PIDS+=($!)
done

echo ""
echo "🎉 All 18 services started!"
echo ""
echo "  API Gateway:  http://localhost:3000"
echo "  Admin Panel:  http://localhost:3017"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

wait
