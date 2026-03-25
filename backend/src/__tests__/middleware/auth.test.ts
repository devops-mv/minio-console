import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authenticateToken, generateToken, AuthRequest, JWTPayload } from '../../middleware/auth';

// Mock JWT
jest.mock('jsonwebtoken');
const mockJwt = jwt as jest.Mocked<typeof jwt>;

describe('Auth Middleware', () => {
  let mockReq: Partial<AuthRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockReq = {
      headers: {},
      user: undefined
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
    
    // Set environment variables
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_EXPIRES_IN = '3600';
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
  });

  describe('authenticateToken', () => {
    it('should call next() when valid token is provided', () => {
      const mockPayload: JWTPayload = {
        accessKey: 'testuser',
        secretKey: 'testpass'
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token'
      };

      (mockJwt.verify as jest.Mock).mockReturnValue(mockPayload);

      authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockJwt.verify).toHaveBeenCalledWith('valid-token', 'test-secret');
      expect(mockReq.user).toEqual({
        accessKey: 'testuser',
        secretKey: 'testpass'
      });
      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw error when no authorization header is provided', () => {
      mockReq.headers = {};

      expect(() => {
        authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);
      }).toThrow('Access token is required');
    });

    it('should throw error when authorization header is malformed', () => {
      mockReq.headers = {
        authorization: 'InvalidFormat'
      };

      expect(() => {
        authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);
      }).toThrow('Access token is required');
    });

    it('should throw error when authorization header has no token', () => {
      mockReq.headers = {
        authorization: 'Bearer '
      };

      expect(() => {
        authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);
      }).toThrow('Access token is required');
    });

    it('should throw error when JWT verification fails', () => {
      mockReq.headers = {
        authorization: 'Bearer invalid-token'
      };

      (mockJwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid token');
      });

      expect(() => {
        authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);
      }).toThrow('Invalid or expired token');
    });

    it('should handle JWT verification errors gracefully', () => {
      mockReq.headers = {
        authorization: 'Bearer expired-token'
      };

      (mockJwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('Token expired');
      });

      expect(() => {
        authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);
      }).toThrow('Invalid or expired token');
    });

    it('should set user object in request when token is valid', () => {
      const mockPayload: JWTPayload = {
        accessKey: 'admin',
        secretKey: 'adminpass'
      };

      mockReq.headers = {
        authorization: 'Bearer admin-token'
      };

      (mockJwt.verify as jest.Mock).mockReturnValue(mockPayload);

      authenticateToken(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockReq.user).toEqual({
        accessKey: 'admin',
        secretKey: 'adminpass'
      });
    });
  });

  describe('generateToken', () => {
    it('should generate token with correct payload and options', () => {
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      const result = generateToken('testuser', 'testpass');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: 'testuser', secretKey: 'testpass' },
        'test-secret',
        { expiresIn: 3600 }
      );
      expect(result).toBe(mockToken);
    });

    it('should use default expiration when JWT_EXPIRES_IN is not set', () => {
      delete process.env.JWT_EXPIRES_IN;
      
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      generateToken('testuser', 'testpass');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: 'testuser', secretKey: 'testpass' },
        'test-secret',
        { expiresIn: 7200 }
      );
    });

    it('should handle non-numeric JWT_EXPIRES_IN gracefully', () => {
      process.env.JWT_EXPIRES_IN = 'invalid';
      
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      generateToken('testuser', 'testpass');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: 'testuser', secretKey: 'testpass' },
        'test-secret',
        { expiresIn: NaN }
      );
    });

    it('should generate token for different users', () => {
      const mockToken1 = 'token1';
      const mockToken2 = 'token2';
      
      (mockJwt.sign as jest.Mock)
        .mockReturnValueOnce(mockToken1)
        .mockReturnValueOnce(mockToken2);

      const result1 = generateToken('user1', 'pass1');
      const result2 = generateToken('user2', 'pass2');

      expect(result1).toBe(mockToken1);
      expect(result2).toBe(mockToken2);
      expect(mockJwt.sign).toHaveBeenCalledTimes(2);
    });
  });

  describe('JWT_SECRET environment variable', () => {
    it('should work when JWT_SECRET is set', () => {
      process.env.JWT_SECRET = 'custom-secret';
      
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      const result = generateToken('testuser', 'testpass');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: 'testuser', secretKey: 'testpass' },
        'custom-secret',
        { expiresIn: 3600 }
      );
      expect(result).toBe(mockToken);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty strings for accessKey and secretKey', () => {
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      const result = generateToken('', '');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: '', secretKey: '' },
        'test-secret',
        { expiresIn: 3600 }
      );
      expect(result).toBe(mockToken);
    });

    it('should handle special characters in credentials', () => {
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      const result = generateToken('user@domain.com', 'pass!@#$%');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: 'user@domain.com', secretKey: 'pass!@#$%' },
        'test-secret',
        { expiresIn: 3600 }
      );
      expect(result).toBe(mockToken);
    });

    it('should handle very long credentials', () => {
      const longAccessKey = 'a'.repeat(1000);
      const longSecretKey = 'b'.repeat(1000);
      
      const mockToken = 'generated.jwt.token';
      (mockJwt.sign as jest.Mock).mockReturnValue(mockToken);

      const result = generateToken(longAccessKey, longSecretKey);

      expect(mockJwt.sign).toHaveBeenCalledWith(
        { accessKey: longAccessKey, secretKey: longSecretKey },
        'test-secret',
        { expiresIn: 3600 }
      );
      expect(result).toBe(mockToken);
    });
  });
});
