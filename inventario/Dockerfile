FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY proto ./proto

RUN npm run build

EXPOSE 3001

CMD ["npm", "start"]
