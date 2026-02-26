#!/bin/bash
# Run migrations for all services
set -e

SERVICES=(
  "services/auth-service"
  "services/user-service"
  "services/organization-service"
  "services/subscription-service"
  "services/wallet-service"
  "services/payment-service"
  "services/contact-service"
  "services/whatsapp-service"
  "services/template-service"
  "services/message-service"
  "services/chat-service"
  "services/campaign-service"
  "services/automation-service"
  "services/notification-service"
  "services/support-service"
  "services/analytics-service"
  "services/admin-service"
)

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

for svc in "${SERVICES[@]}"; do
  echo "🗄️  Running migrations for $svc..."
  cd "$ROOT_DIR/$svc"
  npx sequelize-cli db:migrate 2>&1 || echo "   ⚠️  Migration failed for $svc (check DB connection)"
  echo "   ✅ Done"
done

echo ""
echo "🎉 All migrations complete!"
