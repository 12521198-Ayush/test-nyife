# 🚀 Nyife — WhatsApp Marketing SaaS Platform

A production-grade, microservices-based WhatsApp Business Platform built with **Node.js**, **Express.js**, **MySQL**, **Redis**, **Kafka**, and **Socket.IO**.

## Architecture

| Service | Port | Database | Description |
|---------|------|----------|-------------|
| **api-gateway** | 3000 | — | Central proxy, JWT auth, RBAC, rate limiting |
| **auth-service** | 3001 | nyife_auth | Registration, login, JWT, OAuth, password reset |
| **user-service** | 3002 | nyife_user | User profiles, settings, API tokens |
| **organization-service** | 3003 | nyife_organization | Organizations, members, roles, permissions |
| **subscription-service** | 3004 | nyife_subscription | Plans, subscriptions, coupons, invoices |
| **wallet-service** | 3005 | nyife_wallet | Digital wallet, credits, transactions |
| **payment-service** | 3006 | nyife_payment | Razorpay + Stripe payments, webhooks |
| **contact-service** | 3007 | nyife_contact | Contacts, groups, tags, CSV import |
| **whatsapp-service** | 3008 | nyife_whatsapp | Embedded Signup, Meta API, webhooks |
| **template-service** | 3009 | nyife_template | Message templates, Meta sync |
| **message-service** | 3010 | nyife_message | Send/receive messages, all types |
| **chat-service** | 3011 | nyife_chat | Real-time inbox, conversations, agents |
| **campaign-service** | 3012 | nyife_campaign | Bulk campaigns, batched sending |
| **automation-service** | 3013 | nyife_automation | Auto-replies, workflows, chatbots |
| **notification-service** | 3014 | nyife_notification | In-app + email notifications |
| **support-service** | 3015 | nyife_support | Support tickets |
| **analytics-service** | 3016 | nyife_analytics | Dashboard, metrics, CSV export |
| **admin-service** | 3017 | nyife_admin | Super admin panel, system settings |

## Tech Stack

- **Runtime**: Node.js 20.x LTS
- **Framework**: Express.js 4.x
- **Database**: MySQL 8.0 (Sequelize ORM)
- **Cache**: Redis 7.x
- **Message Broker**: Apache Kafka (KafkaJS)
- **Real-time**: Socket.IO 4.x
- **Auth**: JWT + Refresh Tokens, bcrypt, Passport.js
- **Payments**: Razorpay + Stripe
- **WhatsApp**: Meta Cloud API v18.0, Embedded Signup
- **Email**: Nodemailer + Handlebars templates

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose

### 1. Start Infrastructure

```bash
# Start MySQL, Redis, Zookeeper, Kafka
docker compose up -d
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual values (Meta App credentials, payment keys, etc.)
```

### 3. Install Dependencies

```bash
# Install all service dependencies
./scripts/install-all.sh
```

### 4. Run Migrations

```bash
# Run database migrations for all services
./scripts/migrate-all.sh
```

### 5. Start All Services

```bash
# Development mode (all services)
./scripts/dev-start.sh

# Or start individually
cd services/auth-service && npm run dev
```

## WhatsApp Embedded Signup

1. Create a Meta App at https://developers.facebook.com
2. Configure the WhatsApp product with Embedded Signup
3. Set your `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` in `.env`
4. The embedded signup flow is handled by `whatsapp-service` at:
   - `POST /api/v1/whatsapp/embedded-signup` — Exchange auth code for access token
   - `GET /api/v1/webhooks/meta` — Webhook verification
   - `POST /api/v1/webhooks/meta` — Webhook handler

## API Gateway Routes

All requests go through the API Gateway at port 3000:

```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/reset-password
GET    /api/v1/users/profile
PUT    /api/v1/users/profile
GET    /api/v1/organizations
POST   /api/v1/organizations
GET    /api/v1/subscriptions/plans
POST   /api/v1/payments/create-order
GET    /api/v1/contacts
POST   /api/v1/contacts
GET    /api/v1/whatsapp/accounts
POST   /api/v1/whatsapp/embedded-signup
GET    /api/v1/templates
POST   /api/v1/messages
GET    /api/v1/chat/conversations
POST   /api/v1/campaigns
GET    /api/v1/automations
GET    /api/v1/notifications
GET    /api/v1/support/tickets
GET    /api/v1/analytics/dashboard
...and 80+ more routes
```

## Kafka Event Flow

```
User registers → auth-service publishes user.registered
                → notification-service creates welcome notification + email

Message sent → message-service publishes message.sent
             → chat-service updates conversation
             → analytics-service increments counter
             → wallet-service debits balance

Campaign started → campaign-service publishes campaign.messages.send
                 → message-service processes batch, sends to Meta API
                 → message-service publishes campaign.message.status
                 → campaign-service updates recipient status + analytics

Payment completed → payment-service publishes payment.completed
                  → subscription-service activates plan
                  → wallet-service credits balance
                  → notification-service sends receipt
```

## Project Structure

```
nyife/
├── docker-compose.yml        # Infrastructure (MySQL, Redis, Kafka)
├── .env.example              # Environment variables template
├── scripts/
│   ├── init-databases.sql    # Create all 17 databases
│   ├── install-all.sh        # Install deps for all services
│   ├── migrate-all.sh        # Run all migrations
│   └── dev-start.sh          # Start all services
├── shared/                   # Shared library
│   ├── errors/               # Error classes
│   ├── utils/                # Logger, response, encryption, constants
│   └── kafka/                # Topic constants
└── services/
    ├── api-gateway/
    ├── auth-service/
    ├── user-service/
    ├── organization-service/
    ├── subscription-service/
    ├── wallet-service/
    ├── payment-service/
    ├── contact-service/
    ├── whatsapp-service/
    ├── template-service/
    ├── message-service/
    ├── chat-service/
    ├── campaign-service/
    ├── automation-service/
    ├── notification-service/
    ├── support-service/
    ├── analytics-service/
    └── admin-service/
```

## License

Private — All Rights Reserved
# test-nyife
