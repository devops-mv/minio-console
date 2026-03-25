import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import { authRouter } from '../../routes/auth';
import { createMinIOAdminService } from '../../services/minioAdminService';
import { generateToken } from '../../middleware/auth';

// Mock dependencies
jest.mock('../../services/minioAdminService');
jest.mock('../../middleware/auth');
jest.mock('../../utils/logger');

const mockCreateMinIOAdminService = createMinIOAdminService as jest.MockedFunction<typeof createMinIOAdminService>;
const mockGenerateToken = generateToken as jest.MockedFunction<typeof generateToken>;

describe('Auth Routes', () => {
  let app: express.Application;
  let mockMinioAdminService: any;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Set environment variables
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_EXPIRES_IN = '3600';
    
    // Create Express app
    app = express();
    app.use(express.json());
    app.use('/auth', authRouter);
    
    // Mock MinIO admin service
    mockMinioAdminService = {
      testConnection: jest.fn(),
      getCurrentUserPolicy: jest.fn()
    };
    mockCreateMinIOAdminService.mockReturnValue(mockMinioAdminService);
    
    // Mock generateToken
    mockGenerateToken.mockReturnValue('mock-jwt-token');
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
  });

  describe('POST /auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      mockMinioAdminService.testConnection.mockResolvedValue(true);
      
      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser',
          secretKey: 'testpass'
        })
        .expect(200);
      
      expect(response.body).toEqual({
        token: 'mock-jwt-token',
        expiresIn: '3600',
        user: {
          accessKey: 'testuser'
        }
      });
      
      expect(mockCreateMinIOAdminService).toHaveBeenCalledWith('testuser', 'testpass');
      expect(mockMinioAdminService.testConnection).toHaveBeenCalled();
      expect(mockGenerateToken).toHaveBeenCalledWith('testuser', 'testpass');
    });

    it('should use default JWT expiration when not set', async () => {
      delete process.env.JWT_EXPIRES_IN;
      mockMinioAdminService.testConnection.mockResolvedValue(true);
      
      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser',
          secretKey: 'testpass'
        })
        .expect(200);
      
      expect(response.body.expiresIn).toBe('7200');
    });

    it('should handle special characters in credentials', async () => {
      mockMinioAdminService.testConnection.mockResolvedValue(true);
      
      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'user@domain.com',
          secretKey: 'pass!@#$%^&*()'
        })
        .expect(200);
      
      expect(response.body.user.accessKey).toBe('user@domain.com');
      expect(mockCreateMinIOAdminService).toHaveBeenCalledWith('user@domain.com', 'pass!@#$%^&*()');
    });
  });

  describe('POST /auth/logout', () => {
    it('should return success message', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .expect(200);
      
      expect(response.body).toEqual({
        message: 'Logged out successfully'
      });
    });
  });

  describe('Route configuration', () => {
    it('should have all required routes', () => {
      const routes = authRouter.stack
        .filter((layer: any) => layer.route)
        .map((layer: any) => ({
          path: layer.route.path,
          methods: Object.keys(layer.route.methods)
        }));
      
      expect(routes).toEqual(
        expect.arrayContaining([
          { path: '/login', methods: ['post'] },
          { path: '/logout', methods: ['post'] },
          { path: '/verify', methods: ['get'] },
          { path: '/current-user-policy', methods: ['get'] }
        ])
      );
    });
  });
});
