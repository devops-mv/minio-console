import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createError } from './errorHandler';
import { logger } from '../utils/logger';

export interface AuthRequest extends Request {
  user?: {
    accessKey: string;
    secretKey: string;
  };
}

export interface JWTPayload {
  accessKey: string;
  secretKey: string;
  iat?: number;
  exp?: number;
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw createError('Access token is required', 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
    req.user = {
      accessKey: decoded.accessKey,
      secretKey: decoded.secretKey,
    };
    next();
  } catch (error) {
    logger.error('Token verification failed:', error);
    throw createError('Invalid or expired token', 403);
  }
};

export const generateToken = (accessKey: string, secretKey: string): string => {
  return jwt.sign(
    { accessKey, secretKey },
    process.env.JWT_SECRET!,
    { expiresIn: parseInt(process.env.JWT_EXPIRES_IN || '7200') }
  );
};
