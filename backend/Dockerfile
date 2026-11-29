FROM node:20-alpine

WORKDIR /app

# Install production dependencies only (excludes devDependencies)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source
COPY . .

EXPOSE 5000
CMD ["node", "server.js"]