import express from 'express';
import Joi from 'joi';
import jwt from 'jsonwebtoken';
import { createMinIOAdminService } from '../services/minioAdminService';
import { generateToken } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent, logger } from '../utils/logger';
import { LoginRequest, LoginResponse } from '../types';
import { authenticateToken, AuthRequest } from '../middleware/auth';

export const authRouter = express.Router();

const loginSchema = Joi.object({
  accessKey: Joi.string().required(),
  secretKey: Joi.string().required(),
});

authRouter.post('/login', validate(loginSchema), asyncHandler(async (req: express.Request, res: express.Response) => {
  const { accessKey, secretKey }: LoginRequest = req.body;

  try {
    // Test MinIO connection with provided credentials
    const minioAdminService = createMinIOAdminService(accessKey, secretKey);
    const isConnected = await minioAdminService.testConnection();

    if (!isConnected) {
      logAuditEvent('LOGIN_FAILED', 'AUTH', accessKey, { reason: 'Invalid credentials' });
      throw createError('Invalid MinIO credentials', 401);
    }

    // Generate JWT token
    const token = generateToken(accessKey, secretKey);

    logAuditEvent('LOGIN_SUCCESS', 'AUTH', accessKey);

    const response: LoginResponse = {
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '7200',
      user: {
        accessKey,
      },
    };

    res.json(response);
  } catch (error: any) {
    logAuditEvent('LOGIN_FAILED', 'AUTH', accessKey, { error: error.message });
    throw error;
  }
}));

authRouter.post('/logout', asyncHandler(async (req: express.Request, res: express.Response) => {
  // Since we're using JWT, logout is handled client-side by removing the token
  // We could implement a token blacklist here if needed
  res.json({ message: 'Logged out successfully' });
}));

authRouter.get('/verify', asyncHandler(async (req: express.Request, res: express.Response) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw createError('No token provided', 401);
  }

  try {
    // The authenticateToken middleware would normally handle this,
    // but for verification we'll do a simple check
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    
    res.json({ 
      valid: true, 
      user: { accessKey: decoded.accessKey }
    });
  } catch (error) {
    throw createError('Invalid token', 403);
  }
}));

authRouter.get('/current-user-policy', authenticateToken, asyncHandler(async (req: AuthRequest, res: express.Response) => {
  try {
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const policy = await minioAdminService.getCurrentUserPolicy();
    
    res.json({ policy });
  } catch (error: any) {
    logAuditEvent('GET_CURRENT_USER_POLICY_FAILED', 'AUTH', 'unknown', { error: error.message });
    throw error;
  }
}));
