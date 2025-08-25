# Multi-stage Dockerfile for MinIO Console Development
FROM node:20-alpine AS development

# Install required tools for development including MinIO client
RUN apk add --no-cache curl && \
    curl https://dl.min.io/client/mc/release/linux-amd64/mc -o /usr/local/bin/mc && \
    chmod +x /usr/local/bin/mc

USER node

RUN echo "alias ll='ls -alhF'" >> /home/node/.shrc

# Set working directory
# WORKDIR /app

# # Copy package files for dependency installation
# COPY package*.json ./
# COPY backend/package*.json ./backend/
# COPY frontend/package*.json ./frontend/

# # Install dependencies
# RUN npm install

# # Install backend dependencies
# WORKDIR /app/backend
# RUN npm install

# # Install frontend dependencies
# WORKDIR /app/frontend
# RUN npm install

# # Set working directory back to root
# WORKDIR /app

# # Development stage
# FROM base AS development

# # Install nodemon globally for backend development
# RUN npm install -g nodemon concurrently

# # # Create non-root user for security
# # RUN addgroup -g 1001 -S nodejs && \
# #     adduser -S minio -u 1001

# # # Change ownership of the app directory
# # RUN chown -R minio:nodejs /app
# # USER minio

# # Expose ports for backend and frontend
# EXPOSE 3000 5173

# # Default command for development
# CMD ["npm", "run", "dev"]

# # Production build stage
# FROM base AS build

# # Copy source code
# COPY . .

# # Build the application
# RUN npm run build

# # Production stage
# FROM node:18-alpine AS production

# WORKDIR /app

# # Copy built application
# COPY --from=build /app/backend/dist ./backend/dist
# COPY --from=build /app/frontend/dist ./frontend/dist
# COPY --from=build /app/backend/package*.json ./backend/
# COPY --from=build /app/package*.json ./

# # Install only production dependencies
# RUN npm ci --only=production
# WORKDIR /app/backend
# RUN npm ci --only=production

# WORKDIR /app

# # Create non-root user
# # RUN addgroup -g 1001 -S nodejs && \
# #     adduser -S minio -u 1001

# # RUN chown -R minio:nodejs /app
# # USER minio

# EXPOSE 3000

# CMD ["npm", "start"]
