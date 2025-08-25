# Docker Development Setup for MinIO Console

This directory contains Docker configuration files for running the MinIO Console in a development environment with Traefik proxy support.

## Files

- `Dockerfile` - Multi-stage Docker image for development and production
- `docker-compose.yml` - Docker Compose configuration with Traefik labels
- `.env` - Environment variables (copy from `env.example`)
- `env.example` - Template for environment variables

## Prerequisites

1. Docker and Docker Compose installed
2. Traefik proxy running with the network specified in `PROXY_NETWORK`
3. Domain name configured in your hosts file (e.g., `127.0.0.1 minio-console.local`)

## Quick Start

1. Copy the environment template:
   ```bash
   cp env.example .env
   ```

2. Update the `.env` file with your configuration:
   - Set `VIRTUAL_HOST` to your desired domain
   - Configure `PROXY_NETWORK` to match your Traefik network
   - Adjust other variables as needed

3. Start the development environment:
   ```bash
   docker-compose up -d
   ```

4. Access the application:
   - MinIO Console: http://minio-console.local (or your configured domain)
   - Backend API: http://localhost:3000
   - Frontend Dev Server: http://localhost:5173

## Environment Variables

### Traefik Configuration
- `VIRTUAL_HOST`: Domain name for the application
- `VIRTUAL_PORT`: Port exposed to Traefik (default: 5173)
- `PROXY_NETWORK`: Traefik network name

### Application Configuration
- `NODE_ENV`: Environment mode (default: development)
- `BACKEND_PORT`: Backend service port (default: 3000)
- `BACKEND_PORT_EXTERNAL`: External backend port mapping (default: 3000)
- `FRONTEND_PORT_EXTERNAL`: External frontend port mapping (default: 5173)
- `FRONTEND_PORT`: Frontend development server port (default: 5173)
- `FRONTEND_URL`: Frontend URL for CORS (default: http://localhost:5173)

### MinIO Configuration (External Server)
- `MINIO_ENDPOINT`: Your MinIO server endpoint (default: localhost)
- `MINIO_PORT`: MinIO server port (default: 9000)
- `MINIO_PATH_STYLE`: Use path-style addressing (default: false)
- `MINIO_USE_SSL`: Whether to use SSL for MinIO connection (default: false)

### API Configuration
- `VITE_API_URL`: API base URL for frontend (default: http://localhost:3000/api)

### Security Configuration
- `JWT_SECRET`: Secret key for JWT tokens (default: jwt-secret)
- `JWT_EXPIRES_IN`: JWT token expiry time in seconds (default: 7200)

### Rate Limiting
- `RATE_LIMIT_WINDOW`: Rate limiting window in minutes (default: 15)
- `RATE_LIMIT_MAX_REQUESTS`: Maximum requests per window (default: 100)

## Commands

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Rebuild containers
docker-compose up --build

# Access container shell
docker-compose exec minio-console sh
```

## Traefik Configuration

The setup includes labels for both Traefik v1 and v2:

### Traefik v1 Labels
- `traefik.enable=true`
- `traefik.frontend.rule=Host:${VIRTUAL_HOST}`
- `traefik.docker.network=${PROXY_NETWORK}`
- `traefik.port=${VIRTUAL_PORT}`

### Traefik v2 Labels
- `traefik.http.routers.minio-console.rule=Host(\`${VIRTUAL_HOST}\`)`
- `traefik.http.routers.minio-console.entrypoints=web`
- `traefik.http.services.minio-console.loadbalancer.server.port=${VIRTUAL_PORT}`

## Production Build

To build for production:

```bash
docker build -f Dockerfile --target production -t minio-console:prod ..
```

## Troubleshooting

1. **Port conflicts**: Ensure ports 3000 and 5173 are available
2. **Network issues**: Verify Traefik network exists and is external
3. **Permission issues**: Check file permissions for mounted volumes
4. **Domain resolution**: Add domain to your hosts file for local development
5. **MinIO connection**: Ensure your external MinIO server is accessible and credentials are correct
