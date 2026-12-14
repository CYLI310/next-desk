FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY shared ./shared
COPY public ./public
USER node
EXPOSE 3911
CMD ["node", "server.js"]
