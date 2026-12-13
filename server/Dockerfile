FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
RUN mkdir -p /app/src/uploads && chown node:node /app/src/uploads
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
