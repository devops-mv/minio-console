# MinIO Console

A comprehensive web-based administration console for MinIO object storage, built with TypeScript, Node.js, and Vue.js.

## Features

- **Object Browser**: Browse, upload, download, and delete objects in MinIO buckets with pagination support
- **Bucket Management**: Create, delete, and configure MinIO buckets
- **Access Key Management**: Generate, manage, and control access keys with status control
- **Policy Management**: Create and manage JSON-based access policies with validation
- **User Management**: Create and manage user accounts with policy assignments and status control
- **Group Management**: Organize users into groups with collective permissions and policy management
- **Secure Authentication**: JWT-based authentication with MinIO credentials
- **Audit Logging**: Track administrative actions and changes
- **Responsive UI**: Modern, responsive interface built with TailwindCSS
- **File Sharing**: Generate presigned URLs for secure file sharing
- **Theme Support**: Light/dark theme toggle
- **File Preview**: Preview various file types directly in the browser

## Architecture

### Backend (Node.js + TypeScript)
- Express.js server with comprehensive API endpoints
- MinIO SDK integration for object storage operations
- JWT-based authentication middleware
- Input validation with Joi
- Structured error handling and logging with Winston
- Rate limiting and security headers with Helmet
- File upload handling with Multer (100MB limit)
- Comprehensive audit logging for all operations

### Frontend (Vue.js + TypeScript)
- Vue 3 with Composition API and `<script setup>`
- Pinia for state management
- Vue Router for navigation
- TailwindCSS for styling
- Headless UI for accessible components
- Heroicons for consistent iconography
- Vue Toastification for user notifications
- Vitest for testing

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Running MinIO server
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd minio-console
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Backend configuration (`backend/env.example` → `backend/.env`):
   ```env
   # MinIO Configuration
   MINIO_ENDPOINT=localhost
   MINIO_PORT=9000
   MINIO_USE_SSL=false
   MINIO_ACCESS_KEY=minioadmin
   MINIO_SECRET_KEY=minioadmin

   # Server Configuration
   PORT=3001
   NODE_ENV=development

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_EXPIRES_IN=24h

   # CORS Configuration
   FRONTEND_URL=http://localhost:3000

   # Rate Limiting
   RATE_LIMIT_WINDOW=15
   RATE_LIMIT_MAX_REQUESTS=100
   ```

4. **Start the development servers**
   ```bash
   # Start both backend and frontend
   npm run dev

   # Or start individually
   npm run dev:backend    # Backend on port 3001
   npm run dev:frontend   # Frontend on port 3000
   ```

5. **Access the application**
   - Open http://localhost:3000 in your browser
   - Login with your MinIO credentials (default: minioadmin/minioadmin)

### Docker Development

For Docker-based development with Traefik proxy support:

```bash
cd docker
cp env.example .env
# Configure your .env file
docker-compose up -d
```

See `docker/README.md` for detailed Docker setup instructions.

### Production Build

```bash
# Build both backend and frontend
npm run build

# Start production server
npm start
```

## API Documentation

### Authentication
- `POST /api/auth/login` - Login with MinIO credentials
- `POST /api/auth/logout` - Logout
- `GET /api/auth/verify` - Verify JWT token

### Buckets
- `GET /api/buckets` - List all buckets
- `POST /api/buckets` - Create a new bucket
- `DELETE /api/buckets/:bucketName` - Delete a bucket
- `GET /api/buckets/:bucketName/exists` - Check if bucket exists

### Objects
- `GET /api/objects/:bucketName` - List objects in bucket (with prefix and recursive options)
- `GET /api/objects/:bucketName/v2` - List objects with pagination support
- `POST /api/objects/:bucketName/upload` - Upload file to bucket (100MB limit)
- `GET /api/objects/:bucketName/:objectName/download` - Download object
- `DELETE /api/objects/:bucketName/:objectName` - Delete object
- `GET /api/objects/:bucketName/:objectName/stat` - Get object metadata
- `POST /api/objects/:bucketName/:objectName/presigned-url` - Generate presigned URL for GET/PUT operations

### Access Keys
- `GET /api/access-keys` - List access keys
- `POST /api/access-keys` - Generate new access key
- `PUT /api/access-keys/:accessKey` - Update access key
- `DELETE /api/access-keys/:accessKey` - Delete access key
- `PATCH /api/access-keys/:accessKey/status` - Enable/disable access key

### Policies
- `GET /api/policies` - List policies
- `POST /api/policies` - Create policy
- `GET /api/policies/:policyName` - Get policy details
- `PUT /api/policies/:policyName` - Update policy
- `DELETE /api/policies/:policyName` - Delete policy
- `POST /api/policies/validate` - Validate policy JSON

### Users
- `GET /api/users` - List users
- `POST /api/users` - Create user
- `PUT /api/users/:accessKey` - Update user
- `DELETE /api/users/:accessKey` - Delete user
- `PATCH /api/users/:accessKey/status` - Enable/disable user
- `POST /api/users/:accessKey/policies` - Attach policies to user
- `DELETE /api/users/:accessKey/policies` - Detach policies from user

### Groups
- `GET /api/groups` - List groups
- `POST /api/groups` - Create group
- `PUT /api/groups/:groupName` - Update group
- `DELETE /api/groups/:groupName` - Delete group
- `POST /api/groups/:groupName/members` - Add members to group
- `DELETE /api/groups/:groupName/members` - Remove members from group
- `POST /api/groups/:groupName/policies` - Attach policies to group
- `DELETE /api/groups/:groupName/policies` - Detach policies from group

## Testing

```bash
# Run backend tests
npm run test:backend

# Run frontend tests
npm run test:frontend

# Run all tests
npm test

# Run tests with coverage
npm run test:coverage --workspace=frontend
```

## Security Features

- JWT-based authentication with configurable expiry
- Rate limiting with configurable windows and request limits
- CORS protection
- Input validation and sanitization with Joi
- Security headers with Helmet.js
- Comprehensive audit logging for all administrative actions
- Secure file upload handling with size limits
- Presigned URL generation with configurable expiry

## Development

### Code Style
- TypeScript for type safety
- ESLint for code linting
- Prettier for code formatting
- SOLID principles implementation
- Comprehensive error handling
- Vue 3 Composition API with `<script setup>`

### Project Structure
```
minio-console/
├── backend/                 # Node.js backend
│   ├── src/
│   │   ├── config/         # Configuration files
│   │   ├── middleware/     # Express middleware
│   │   ├── routes/         # API route handlers
│   │   ├── services/       # Business logic services
│   │   ├── types/          # TypeScript type definitions
│   │   └── utils/          # Utility functions
│   ├── logs/               # Application logs
│   └── package.json
├── frontend/               # Vue.js frontend
│   ├── src/
│   │   ├── api/           # API client functions
│   │   ├── components/    # Vue components
│   │   ├── layouts/       # Layout components
│   │   ├── stores/        # Pinia stores
│   │   ├── types/         # TypeScript types
│   │   ├── views/         # Page components
│   │   └── router/        # Vue Router configuration
│   └── package.json
├── docker/                 # Docker configuration
│   ├── Dockerfile         # Multi-stage Docker image
│   ├── docker-compose.yml # Development environment
│   └── README.md          # Docker setup guide
└── package.json           # Root package.json with workspaces
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API endpoints and examples

## Roadmap

- [x] Object pagination support
- [x] Presigned URL generation
- [x] File preview capabilities
- [x] Theme toggle functionality
- [x] Comprehensive audit logging
- [x] Docker development environment
- [ ] Real-time notifications
- [ ] Advanced bucket policies
- [ ] Object versioning support
- [ ] Detailed analytics dashboard
- [ ] LDAP/Active Directory integration
- [ ] Multi-tenant support
- [ ] Advanced search and filtering
