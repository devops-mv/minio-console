# Backend Test Suite

This directory contains comprehensive unit tests for the MinIO Console backend application.

## Test Structure

### Core Components
- **`minioAdminService.test.ts`** - Tests for the MinIO administration service
- **`middleware/`** - Tests for all middleware components
  - **`auth.test.ts`** - Authentication middleware tests
  - **`errorHandler.test.ts`** - Error handling middleware tests
  - **`rateLimiter.test.ts`** - Rate limiting middleware tests
  - **`validation.test.ts`** - Input validation middleware tests
- **`routes/`** - Tests for API route handlers
  - **`auth.test.ts`** - Authentication routes tests
  - **`index.test.ts`** - Main router configuration tests
- **`utils/`** - Tests for utility functions
  - **`logger.test.ts`** - Logging utility tests
- **`config/`** - Tests for configuration modules
  - **`minio.test.ts`** - MinIO configuration tests
- **`index.test.ts`** - Main application setup tests

### Test Coverage

The test suite provides comprehensive coverage for:

1. **MinIOAdminService** - All CRUD operations for users, groups, policies, buckets, and objects
2. **Authentication** - JWT token generation, validation, and middleware
3. **Error Handling** - Custom error creation, async error handling, and error responses
4. **Rate Limiting** - Request limiting configuration and behavior
5. **Input Validation** - Joi schema validation for request bodies, queries, and parameters
6. **Logging** - Winston logger configuration and audit logging
7. **Configuration** - Environment variable handling and MinIO client setup
8. **Routes** - API endpoint registration and middleware integration
9. **Server Setup** - Express app configuration, middleware order, and production/development modes

## Running Tests

### Individual Test Files
```bash
# Run specific test file
npm test -- minioAdminService.test.ts

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### All Tests
```bash
# Run all tests
npm test

# Run tests from root workspace
npm run test:backend
```

### Test Commands
- `npm test` - Run all tests once
- `npm run test:watch` - Run tests in watch mode (re-runs on file changes)
- `npm run test:coverage` - Run tests with coverage report

## Test Configuration

### Jest Configuration (`jest.config.js`)
- TypeScript support with `ts-jest`
- Coverage thresholds: 80% for branches, functions, lines, and statements
- Test timeout: 10 seconds
- Coverage reports in text, lcov, and HTML formats

### Test Setup (`setup.ts`)
- Environment variable configuration for testing
- Global test utilities and mocks
- Console output suppression during tests
- Test timeout configuration

## Test Utilities

### Global Test Helpers
```typescript
// Create mock request objects
const req = global.testUtils.createMockRequest({
  body: { accessKey: 'user', secretKey: 'pass' }
});

// Create mock response objects
const res = global.testUtils.createMockResponse();

// Create mock next function
const next = global.testUtils.createMockNext();

// Create mock user objects
const user = global.testUtils.createMockUser({
  accessKey: 'admin'
});
```

## Mocking Strategy

### External Dependencies
- **MinIO Client** - Mocked to avoid external service calls
- **Child Process** - Mocked for `mc` command execution
- **File System** - Mocked for temporary file operations
- **JWT** - Mocked for token verification testing

### Internal Dependencies
- **Services** - Mocked for isolated unit testing
- **Middleware** - Tested independently with mock request/response objects
- **Routes** - Tested with mocked service dependencies

## Test Patterns

### Service Testing
```typescript
describe('MinIOAdminService', () => {
  let service: MinIOAdminService;
  let mockConfig: any;

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup mocks and service instance
  });

  it('should handle successful operations', async () => {
    // Test happy path
  });

  it('should handle errors gracefully', async () => {
    // Test error scenarios
  });
});
```

### Middleware Testing
```typescript
describe('Auth Middleware', () => {
  let mockReq: Partial<AuthRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    // Setup mock objects
  });

  it('should call next() when validation passes', () => {
    // Test middleware behavior
  });
});
```

### Route Testing
```typescript
describe('Auth Routes', () => {
  let app: express.Application;
  let mockMinioAdminService: any;

  beforeEach(() => {
    // Setup Express app with mocked dependencies
  });

  it('should login successfully with valid credentials', async () => {
    // Test route behavior
  });
});
```

## Coverage Goals

- **Branches**: 80% - Ensure all conditional logic paths are tested
- **Functions**: 80% - Test all public and private methods
- **Lines**: 80% - Cover all executable code paths
- **Statements**: 80% - Ensure comprehensive test coverage

## Best Practices

1. **Isolation** - Each test should be independent and not affect others
2. **Mocking** - Mock external dependencies to focus on unit behavior
3. **Edge Cases** - Test boundary conditions and error scenarios
4. **Descriptive Names** - Use clear, descriptive test names
5. **Setup/Teardown** - Use beforeEach/afterEach for consistent test state
6. **Assertions** - Make specific assertions about expected behavior

## Troubleshooting

### Common Issues
1. **Import Errors** - Ensure all dependencies are properly mocked
2. **Timeout Errors** - Increase test timeout in jest.config.js
3. **Environment Variables** - Check setup.ts for required environment variables
4. **Mock Configuration** - Verify mock implementations match expected behavior

### Debug Mode
```bash
# Run tests with verbose output
npm test -- --verbose

# Run specific test with debug output
npm test -- --verbose --testNamePattern="should login successfully"
```

## Continuous Integration

The test suite is designed to run in CI/CD environments:
- Fast execution (< 10 seconds for full suite)
- Deterministic results (no external dependencies)
- Comprehensive coverage reporting
- Exit codes for CI pipeline integration
