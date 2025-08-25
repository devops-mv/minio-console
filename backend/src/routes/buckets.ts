import express from 'express';
import Joi from 'joi';
import { createMinIOAdminService } from '../services/minioAdminService';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validate, validateParams } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent, logger } from '../utils/logger';

export const bucketsRouter = express.Router();

const createBucketSchema = Joi.object({
  name: Joi.string().min(3).max(63).pattern(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/).required(),
  region: Joi.string().optional(),
});

const bucketParamsSchema = Joi.object({
  bucketName: Joi.string().required(),
});

// Apply authentication middleware to all routes
bucketsRouter.use(authenticateToken);

// List all buckets
bucketsRouter.get('/', asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
  const detailed = req.query.detailed === 'true';
  
  try {
    const buckets = await minioAdminService.listBuckets(detailed);
    logAuditEvent('LIST_BUCKETS', 'BUCKET', req.user!.accessKey, { detailed });
    res.json(buckets);
  } catch (error: any) {
    logAuditEvent('LIST_BUCKETS_FAILED', 'BUCKET', req.user!.accessKey, { error: error.message });
    throw createError('Failed to list buckets', 500);
  }
}));

// Create a new bucket
bucketsRouter.post('/', validate(createBucketSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { name, region } = req.body;
  const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

  try {
    // Check if bucket already exists
    const exists = await minioAdminService.bucketExists(name);
    if (exists) {
      throw createError('Bucket already exists', 409);
    }

    await minioAdminService.createBucket(name, region);
    logAuditEvent('CREATE_BUCKET', 'BUCKET', req.user!.accessKey, { bucketName: name, region });
    
    res.status(201).json({ 
      message: 'Bucket created successfully',
      bucket: { name, region }
    });
  } catch (error: any) {
    logAuditEvent('CREATE_BUCKET_FAILED', 'BUCKET', req.user!.accessKey, { bucketName: name, error: error.message });
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to create bucket', 500);
  }
}));

// Check if bucket exists
bucketsRouter.get('/:bucketName/exists', validateParams(bucketParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { bucketName } = req.params;
  const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

  try {
    const exists = await minioAdminService.bucketExists(bucketName);
    res.json({ exists });
  } catch (error: any) {
    throw createError('Failed to check bucket existence', 500);
  }
}));

// Delete a bucket
bucketsRouter.delete('/:bucketName', validateParams(bucketParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { bucketName } = req.params;
  const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

  try {
    // Check if bucket exists
    const exists = await minioAdminService.bucketExists(bucketName);
    if (!exists) {
      throw createError('Bucket not found', 404);
    }

    // Check if bucket is empty
    const objects = await minioAdminService.listObjects(bucketName, '', true);
    if (objects.length > 0) {
      throw createError('Cannot delete non-empty bucket', 400);
    }

    await minioAdminService.deleteBucket(bucketName);
    logAuditEvent('DELETE_BUCKET', 'BUCKET', req.user!.accessKey, { bucketName });
    
    res.json({ message: 'Bucket deleted successfully' });
  } catch (error: any) {
    logAuditEvent('DELETE_BUCKET_FAILED', 'BUCKET', req.user!.accessKey, { bucketName, error: error.message });
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to delete bucket', 500);
  }
}));

// Get bucket policy (placeholder - MinIO SDK doesn't directly support this)
bucketsRouter.get('/:bucketName/policy', validateParams(bucketParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { bucketName } = req.params;
  
  // This would require additional MinIO admin API integration
  res.json({ 
    message: 'Bucket policy management requires MinIO Admin API integration',
    bucketName 
  });
}));

// Set bucket policy (placeholder - MinIO SDK doesn't directly support this)
bucketsRouter.put('/:bucketName/policy', validateParams(bucketParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { bucketName } = req.params;
  const { policy } = req.body;
  
  // This would require additional MinIO admin API integration
  logAuditEvent('SET_BUCKET_POLICY_ATTEMPTED', 'BUCKET', req.user!.accessKey, { bucketName });
  
  res.json({ 
    message: 'Bucket policy management requires MinIO Admin API integration',
    bucketName,
    policy 
  });
}));
