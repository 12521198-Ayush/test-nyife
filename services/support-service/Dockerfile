FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --production

COPY src ./src

RUN mkdir -p /app/uploads

EXPOSE 3015

CMD ["node", "src/server.js"]
