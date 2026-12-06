
FROM node:22-bookworm-slim

# Install native build dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy backend package files
COPY backend/package*.json ./backend/

# Install production dependencies
WORKDIR /app/backend
RUN npm ci --omit=dev

# Copy application source
COPY backend/ ./

# Copy database schema
WORKDIR /app
COPY db/ ./db/

# Create app directory and assign ownership
RUN mkdir -p /app/db && chown -R node:node /app

# Run application as non-root user
USER node

# Backend port
EXPOSE 5001

# Start application
CMD ["node", "backend/server.js"]
