import { Request, Response, NextFunction } from 'express';
import { createError, errorHandler, asyncHandler, ApiError } from '../../middleware/errorHandler';

// Mock the logger to avoid actual logging during tests
jest.mock('../../utils/logger', () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('Error Handler Middleware', () => {
  let mockReq: Partial<Request> & { path?: string; ip?: string; method?: string; url?: string };
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockReq = {
      url: '/test',
      method: 'GET',
      ip: '127.0.0.1',
      path: '/test'
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
  });

  describe('createError', () => {
    it('should create error with default status code', () => {
      const error = createError('Test error');
      
      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(500);
      expect(error.isOperational).toBe(true);
      expect(error).toBeInstanceOf(Error);
    });

    it('should create error with custom status code', () => {
      const error = createError('Not found', 404);
      
      expect(error.message).toBe('Not found');
      expect(error.statusCode).toBe(404);
      expect(error.isOperational).toBe(true);
    });

    it('should create error with different status codes', () => {
      const error400 = createError('Bad request', 400);
      const error401 = createError('Unauthorized', 401);
      const error403 = createError('Forbidden', 403);
      const error500 = createError('Server error', 500);
      
      expect(error400.statusCode).toBe(400);
      expect(error401.statusCode).toBe(401);
      expect(error403.statusCode).toBe(403);
      expect(error500.statusCode).toBe(500);
    });

    it('should handle empty message', () => {
      const error = createError('', 400);
      
      expect(error.message).toBe('');
      expect(error.statusCode).toBe(400);
    });

    it('should handle very long message', () => {
      const longMessage = 'a'.repeat(10000);
      const error = createError(longMessage, 400);
      
      expect(error.message).toBe(longMessage);
      expect(error.statusCode).toBe(400);
    });

    it('should handle special characters in message', () => {
      const specialMessage = 'Error with special chars: !@#$%^&*()_+-=[]{}|;:,.<>?';
      const error = createError(specialMessage, 400);
      
      expect(error.message).toBe(specialMessage);
      expect(error.statusCode).toBe(400);
    });
  });

  describe('errorHandler', () => {
    it('should handle error with status code', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle error without status code', () => {
      const error = new Error('Test error');

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle error with empty message', () => {
      const error: ApiError = new Error('');
      error.statusCode = 400;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle error with undefined message', () => {
      const error: ApiError = new Error();
      error.statusCode = 400;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should include timestamp in response', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      const beforeCall = new Date();
      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);
      const afterCall = new Date();

      const responseCall = mockRes.json as jest.Mock;
      const responseData = responseCall.mock.calls[0][0];
      
      expect(responseData.timestamp).toBeDefined();
      
      const timestamp = new Date(responseData.timestamp);
      expect(timestamp.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime());
      expect(timestamp.getTime()).toBeLessThanOrEqual(afterCall.getTime());
    });

    it('should include request path in response', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      const responseCall = mockRes.json as jest.Mock;
      const responseData = responseCall.mock.calls[0][0];
      
      expect(responseData.path).toBe('/test');
    });

    it('should handle different request methods', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      mockReq.method = 'POST';
      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle different request URLs', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      mockReq.url = '/api/users/123';
      mockReq.path = '/api/users/123';
      
      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      const responseCall = mockRes.json as jest.Mock;
      const responseData = responseCall.mock.calls[0][0];
      
      expect(responseData.path).toBe('/api/users/123');
    });

    it('should handle different IP addresses', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;

      mockReq.ip = '192.168.1.1';
      
      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle error with stack trace', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;
      error.stack = 'Error: Test error\n    at test.js:1:1';

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle error without stack trace', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 400;
      delete error.stack;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Test error',
        timestamp: expect.any(String),
        path: '/test'
      });
    });
  });

  describe('asyncHandler', () => {
    it('should handle successful async function', async () => {
      const asyncFunction = jest.fn().mockResolvedValue('success');
      const wrappedFunction = asyncHandler(asyncFunction);

      await wrappedFunction(mockReq as Request, mockRes as Response, mockNext);

      expect(asyncFunction).toHaveBeenCalledWith(mockReq, mockRes, mockNext);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle async function that throws error', async () => {
      const error = new Error('Async error');
      const asyncFunction = jest.fn().mockRejectedValue(error);
      const wrappedFunction = asyncHandler(asyncFunction);

      await wrappedFunction(mockReq as Request, mockRes as Response, mockNext);

      expect(asyncFunction).toHaveBeenCalledWith(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should handle multiple async functions', async () => {
      const asyncFunction1 = jest.fn().mockResolvedValue('success1');
      const asyncFunction2 = jest.fn().mockResolvedValue('success2');
      
      const wrappedFunction1 = asyncHandler(asyncFunction1);
      const wrappedFunction2 = asyncHandler(asyncFunction2);

      await wrappedFunction1(mockReq as Request, mockRes as Response, mockNext);
      await wrappedFunction2(mockReq as Request, mockRes as Response, mockNext);

      expect(asyncFunction1).toHaveBeenCalledTimes(1);
      expect(asyncFunction2).toHaveBeenCalledTimes(1);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Error types and inheritance', () => {
    it('should create error that is instance of Error', () => {
      const error = createError('Test error');
      expect(error).toBeInstanceOf(Error);
    });

    it('should create error that is instance of ApiError', () => {
      const error = createError('Test error');
      expect(error).toHaveProperty('statusCode');
      expect(error).toHaveProperty('isOperational');
    });

    it('should allow extending ApiError', () => {
      class CustomError extends Error implements ApiError {
        statusCode: number;
        isOperational: boolean;

        constructor(message: string, statusCode: number) {
          super(message);
          this.statusCode = statusCode;
          this.isOperational = true;
        }
      }

      const customError = new CustomError('Custom error', 422);
      expect(customError).toBeInstanceOf(Error);
      expect(customError).toBeInstanceOf(CustomError);
      expect(customError.statusCode).toBe(422);
      expect(customError.isOperational).toBe(true);
    });
  });

  describe('Edge cases', () => {
    it('should handle error with non-string message', () => {
      const error: ApiError = new Error(123 as any);
      error.statusCode = 400;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: '123',
        timestamp: expect.any(String),
        path: '/test'
      });
    });

    it('should handle very large status codes', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = 999999;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(999999);
    });

    it('should handle negative status codes', () => {
      const error: ApiError = new Error('Test error');
      error.statusCode = -100;

      errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(-100);
    });
  });
});
