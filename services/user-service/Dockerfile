FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --production

COPY src ./src

RUN mkdir -p uploads/avatars

EXPOSE 3002

CMD ["node", "src/server.js"]
