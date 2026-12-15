
FROM node:22-bookworm-slim

WORKDIR /app

# Copy dependency manifests
COPY backend/package*.json ./backend/

# Install production dependencies only
WORKDIR /app/backend
RUN npm ci --omit=dev

# Copy backend source code
COPY backend/ ./

# Set application directory permissions
RUN chown -R node:node /app

# Run as non-root user
USER node

EXPOSE 5001

CMD ["node", "server.js"]
