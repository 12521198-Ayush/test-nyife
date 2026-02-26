FROM node:20-alpine AS base
WORKDIR /app

# Install shared dependencies
COPY shared/package*.json shared/
RUN cd shared && npm ci --production 2>/dev/null || cd shared && npm install --production

# Copy shared source
COPY shared/ shared/

# ── Service build ──
ARG BUILD_SERVICE
COPY services/${BUILD_SERVICE}/package*.json services/${BUILD_SERVICE}/
RUN cd services/${BUILD_SERVICE} && npm ci --production 2>/dev/null || cd services/${BUILD_SERVICE} && npm install --production

COPY services/${BUILD_SERVICE}/ services/${BUILD_SERVICE}/

WORKDIR /app/services/${BUILD_SERVICE}

EXPOSE ${PORT:-3000}

CMD ["node", "src/server.js"]
