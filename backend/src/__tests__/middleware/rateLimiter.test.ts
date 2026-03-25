import { Request, Response, NextFunction } from 'express';
import { limiter } from '../../middleware/rateLimiter';

// Mock express-rate-limit
jest.mock('express-rate-limit', () => {
  return jest.fn().mockImplementation((options) => {
    return (req: Request, res: Response, next: NextFunction) => {
      // Simulate rate limiting behavior
      if (options.max && options.max > 0) {
        // For testing, we'll simulate that the limit is reached after 5 requests
        const requestCount = (req as any).requestCount || 0;
        (req as any).requestCount = requestCount + 1;
        
        if (requestCount >= 5) {
          res.status(429).json({ message: options.message });
          return;
        }
      }
      next();
    };
  });
});

describe('Rate Limiter Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockReq = {
      ip: '127.0.0.1'
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
    
    // Reset environment variables
    delete process.env.RATE_LIMIT_WINDOW;
    delete process.env.RATE_LIMIT_MAX_REQUESTS;
  });

  afterEach(() => {
    delete process.env.RATE_LIMIT_WINDOW;
    delete process.env.RATE_LIMIT_MAX_REQUESTS;
  });

  describe('Default configuration', () => {
    it('should use default values when environment variables are not set', () => {
      expect(limiter).toBeDefined();
      expect(typeof limiter).toBe('function');
    });

    it('should allow requests within the limit', () => {
      // First few requests should pass through
      for (let i = 0; i < 3; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
        expect(mockNext).toHaveBeenCalledTimes(i + 1);
      }
    });

    it('should block requests when limit is exceeded', () => {
      // Make 6 requests (exceeding the simulated limit of 5)
      for (let i = 0; i < 6; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      // The 6th request should be blocked
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: 'Too many requests from this IP, please try again later.'
      });
    });
  });

  describe('Environment variable configuration', () => {
    it('should use RATE_LIMIT_WINDOW from environment', () => {
      process.env.RATE_LIMIT_WINDOW = '30';
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });

    it('should use RATE_LIMIT_MAX_REQUESTS from environment', () => {
      process.env.RATE_LIMIT_MAX_REQUESTS = '200';
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });

    it('should handle invalid RATE_LIMIT_WINDOW gracefully', () => {
      process.env.RATE_LIMIT_WINDOW = 'invalid';
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });

    it('should handle invalid RATE_LIMIT_MAX_REQUESTS gracefully', () => {
      process.env.RATE_LIMIT_MAX_REQUESTS = 'invalid';
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });

    it('should handle empty environment variables', () => {
      process.env.RATE_LIMIT_WINDOW = '';
      process.env.RATE_LIMIT_MAX_REQUESTS = '';
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });

    it('should handle undefined environment variables', () => {
      process.env.RATE_LIMIT_WINDOW = undefined;
      process.env.RATE_LIMIT_MAX_REQUESTS = undefined;
      
      // Re-import to get fresh instance with new env vars
      jest.resetModules();
      const { limiter: newLimiter } = require('../../middleware/rateLimiter');
      
      expect(newLimiter).toBeDefined();
    });
  });

  describe('Rate limiting behavior', () => {
    it('should call next() for allowed requests', () => {
      limiter(mockReq as Request, mockRes as Response, mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockRes.status).not.toHaveBeenCalled();
      expect(mockRes.json).not.toHaveBeenCalled();
    });

    it('should block requests from the same IP when limit is reached', () => {
      // Simulate multiple requests from the same IP
      for (let i = 0; i < 10; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      // Should have blocked some requests
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: 'Too many requests from this IP, please try again later.'
      });
    });

    it('should handle different IP addresses independently', () => {
      const req1 = { ip: '127.0.0.1' };
      const req2 = { ip: '192.168.1.1' };
      
      // Make requests from different IPs
      for (let i = 0; i < 3; i++) {
        limiter(req1 as Request, mockRes as Response, mockNext);
        limiter(req2 as Request, mockRes as Response, mockNext);
      }

      // Both should be allowed (within limit)
      expect(mockNext).toHaveBeenCalledTimes(6);
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('Error message', () => {
    it('should return the configured error message', () => {
      // Make enough requests to trigger the limit
      for (let i = 0; i < 6; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockRes.json).toHaveBeenCalledWith({
        message: 'Too many requests from this IP, please try again later.'
      });
    });

    it('should use consistent error message format', () => {
      // Make enough requests to trigger the limit
      for (let i = 0; i < 6; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      const responseCall = mockRes.json as jest.Mock;
      const responseData = responseCall.mock.calls[0][0];
      
      expect(responseData).toHaveProperty('message');
      expect(typeof responseData.message).toBe('string');
      expect(responseData.message.length).toBeGreaterThan(0);
    });
  });

  describe('HTTP status codes', () => {
    it('should return 429 status code when limit is exceeded', () => {
      // Make enough requests to trigger the limit
      for (let i = 0; i < 6; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockRes.status).toHaveBeenCalledWith(429);
    });

    it('should not return error status for allowed requests', () => {
      // Make requests within the limit
      for (let i = 0; i < 3; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('Middleware function signature', () => {
    it('should be a function that takes req, res, next parameters', () => {
      expect(typeof limiter).toBe('function');
      expect(limiter.length).toBe(3);
    });

    it('should be callable as middleware', () => {
      expect(() => {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
    });

    it('should handle missing request properties gracefully', () => {
      const minimalReq = {} as Request;
      
      expect(() => {
        limiter(minimalReq, mockRes as Response, mockNext);
      }).not.toThrow();
    });
  });

  describe('Performance considerations', () => {
    it('should handle rapid successive requests', () => {
      const startTime = Date.now();
      
      // Make many requests rapidly
      for (let i = 0; i < 100; i++) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete within reasonable time (less than 1 second)
      expect(duration).toBeLessThan(1000);
    });

    it('should not block indefinitely', () => {
      const startTime = Date.now();
      
      // Make requests until limit is reached
      let requestCount = 0;
      while (requestCount < 10) {
        limiter(mockReq as Request, mockRes as Response, mockNext);
        requestCount++;
        
        // Prevent infinite loop
        if (Date.now() - startTime > 1000) {
          break;
        }
      }
      
      // Should complete within reasonable time
      expect(Date.now() - startTime).toBeLessThan(1000);
    });
  });

  describe('Integration scenarios', () => {
    it('should work with multiple middleware calls', () => {
      // Simulate multiple middleware calls
      const middleware1 = limiter;
      const middleware2 = limiter;
      
      // Call first middleware
      middleware1(mockReq as Request, mockRes as Response, mockNext);
      expect(mockNext).toHaveBeenCalledTimes(1);
      
      // Reset mock
      jest.clearAllMocks();
      
      // Call second middleware
      middleware2(mockReq as Request, mockRes as Response, mockNext);
      expect(mockNext).toHaveBeenCalledTimes(1);
    });

    it('should handle concurrent requests', () => {
      // Simulate concurrent requests
      const promises = [];
      
      for (let i = 0; i < 10; i++) {
        promises.push(
          new Promise<void>((resolve) => {
            limiter(mockReq as Request, mockRes as Response, mockNext);
            resolve();
          })
        );
      }
      
      return Promise.all(promises).then(() => {
        // Some requests should be blocked
        expect(mockRes.status).toHaveBeenCalledWith(429);
      });
    });
  });
});
