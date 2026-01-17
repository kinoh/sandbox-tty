FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --production=false

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Remove dev dependencies
RUN npm ci --production

# Create data directory
RUN mkdir -p /data

EXPOSE 3000

CMD ["npm", "start"]
