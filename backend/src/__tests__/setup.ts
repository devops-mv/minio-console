// Test setup file for Jest
import 'dotenv/config';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_EXPIRES_IN = '3600';
process.env.MINIO_ENDPOINT = 'localhost';
process.env.MINIO_PORT = '9000';
process.env.MINIO_USE_SSL = 'false';
process.env.RATE_LIMIT_WINDOW = '15';
process.env.RATE_LIMIT_MAX_REQUESTS = '100';

// Global test timeout
jest.setTimeout(10000);

// Suppress console logs during tests unless explicitly needed
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalConsoleInfo = console.info;

beforeAll(() => {
  // Suppress console output during tests
  if (process.env.NODE_ENV === 'test') {
    console.log = jest.fn();
    console.error = jest.fn();
    console.warn = jest.fn();
    console.info = jest.fn();
  }
});

afterAll(() => {
  // Restore console output
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
  console.info = originalConsoleInfo;
});

// Global test utilities
declare global {
  var testUtils: {
    createMockRequest: (overrides?: any) => any;
    createMockResponse: (overrides?: any) => any;
    createMockNext: () => jest.Mock;
    createMockUser: (overrides?: any) => any;
  };
}

global.testUtils = {
  createMockRequest: (overrides = {}) => ({
    body: {},
    query: {},
    params: {},
    headers: {},
    method: 'GET',
    url: '/test',
    path: '/test',
    ip: '127.0.0.1',
    ...overrides,
  }),
  
  createMockResponse: (overrides = {}) => {
    const res: any = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
      end: jest.fn().mockReturnThis(),
      ...overrides,
    };
    return res;
  },
  
  createMockNext: () => jest.fn(),
  
  createMockUser: (overrides = {}) => ({
    accessKey: 'testuser',
    secretKey: 'testpass',
    ...overrides,
  }),
};
