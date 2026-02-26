FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --production

COPY src ./src

RUN mkdir -p uploads/csv

EXPOSE 3007

CMD ["node", "src/server.js"]
