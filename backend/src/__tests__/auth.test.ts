import request from 'supertest';
import express from 'express';
import { authRouter } from '../routes/auth';
import { createMinIOAdminService } from '../services/minioAdminService';

// Mock the MinIOAdminService
jest.mock('../services/minioAdminService');
const mockedCreateMinIOAdminService = createMinIOAdminService as jest.MockedFunction<typeof createMinIOAdminService>;

const app = express();
app.use(express.json());
app.use('/auth', authRouter);

describe('Auth Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      const mockTestConnection = jest.fn().mockResolvedValue(true);
      const mockAdminService = { testConnection: mockTestConnection };
      mockedCreateMinIOAdminService.mockReturnValue(mockAdminService as any);

      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser',
          secretKey: 'testpass123'
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.accessKey).toBe('testuser');
      expect(mockTestConnection).toHaveBeenCalledTimes(1);
    });

    it('should fail login with invalid credentials', async () => {
      const mockTestConnection = jest.fn().mockResolvedValue(false);
      const mockAdminService = { testConnection: mockTestConnection };
      mockedCreateMinIOAdminService.mockReturnValue(mockAdminService as any);

      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser',
          secretKey: 'wrongpass'
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
      expect(mockTestConnection).toHaveBeenCalledTimes(1);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser'
          // Missing secretKey
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should handle MinIO connection errors', async () => {
      const mockTestConnection = jest.fn().mockRejectedValue(new Error('Connection failed'));
      const mockAdminService = { testConnection: mockTestConnection };
      mockedCreateMinIOAdminService.mockReturnValue(mockAdminService as any);

      const response = await request(app)
        .post('/auth/login')
        .send({
          accessKey: 'testuser',
          secretKey: 'testpass123'
        });

      expect(response.status).toBe(500);
      expect(mockTestConnection).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /auth/logout', () => {
    it('should logout successfully', async () => {
      const response = await request(app)
        .post('/auth/logout');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message', 'Logged out successfully');
    });
  });
});
