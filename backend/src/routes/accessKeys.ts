import express from 'express';
import Joi from 'joi';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validate, validateParams } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent } from '../utils/logger';
import { AccessKey } from '../types';
import { createMinIOAdminService } from '../services/minioAdminService';

export const accessKeysRouter = express.Router();

const createAccessKeySchema = Joi.object({
  name: Joi.string(),
  description: Joi.string().optional().empty(''),
  expiry: Joi.date().optional(),
  policy: Joi.string().optional(),
});

const updateAccessKeySchema = Joi.object({
  status: Joi.string().valid('enabled', 'disabled').optional(),
  name: Joi.string().optional(),
  description: Joi.string().optional().empty(''),
  expiry: Joi.date().optional(),
  policy: Joi.string().optional(),
});

const accessKeyParamsSchema = Joi.object({
  accessKey: Joi.string().required(),
});

// Apply authentication middleware to all routes
accessKeysRouter.use(authenticateToken);

// List all access keys
accessKeysRouter.get('/', asyncHandler(async (req: AuthRequest, res: express.Response) => {
  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const keysList = await adminService.listAccessKeys();
    
    logAuditEvent('LIST_ACCESS_KEYS', 'ACCESS_KEY', req.user!.accessKey);
    
    res.json({
      accessKeys: keysList,
      count: keysList.length,
    });
  } catch (error: any) {
    logAuditEvent('LIST_ACCESS_KEYS_FAILED', 'ACCESS_KEY', req.user!.accessKey, { error: error.message });
    throw createError('Failed to list access keys', 500);
  }
}));

// Generate a new access key
accessKeysRouter.post('/', validate(createAccessKeySchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { name, description, expiry, policy } = req.body;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const newAccessKey = await adminService.createAccessKey(name, description, expiry ? new Date(expiry) : undefined, policy);
    
    logAuditEvent('CREATE_ACCESS_KEY', 'ACCESS_KEY', req.user!.accessKey, { 
      newAccessKey: newAccessKey.accessKey,
      description,
      policy 
    });
    
    res.status(201).json({
      message: 'Access key created successfully',
      accessKey: newAccessKey,
    });
  } catch (error: any) {
    logAuditEvent('CREATE_ACCESS_KEY_FAILED', 'ACCESS_KEY', req.user!.accessKey, { error: error.message });
    
    if (error.message.includes('already exists')) {
      throw createError('Access key already exists', 409);
    }
    throw createError('Failed to create access key', 500);
  }
}));

// Get access key details
accessKeysRouter.get('/:accessKey', validateParams(accessKeyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { accessKey } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const keyData = await adminService.getAccessKey(accessKey);
    
    logAuditEvent('GET_ACCESS_KEY', 'ACCESS_KEY', req.user!.accessKey, { targetAccessKey: accessKey });
    
    res.json(keyData);
  } catch (error: any) {
    logAuditEvent('GET_ACCESS_KEY_FAILED', 'ACCESS_KEY', req.user!.accessKey, { 
      targetAccessKey: accessKey,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Access key not found', 404);
    }
    throw createError('Failed to get access key', 500);
  }
}));

// Update access key
accessKeysRouter.put('/:accessKey', 
  validateParams(accessKeyParamsSchema),
  validate(updateAccessKeySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { status, name, description, expiry, policy } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedKey = await adminService.updateAccessKey(accessKey, status, name, description, policy, expiry ? new Date(expiry) : undefined);
      
      logAuditEvent('UPDATE_ACCESS_KEY', 'ACCESS_KEY', req.user!.accessKey, { 
        targetAccessKey: accessKey,
        changes: { status, name, description, expiry, policy }
      });
      
      res.json({
        message: 'Access key updated successfully',
        accessKey: updatedKey,
      });
    } catch (error: any) {
      logAuditEvent('UPDATE_ACCESS_KEY_FAILED', 'ACCESS_KEY', req.user!.accessKey, { 
        targetAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Access key not found', 404);
      }
      throw createError('Failed to update access key', 500);
    }
  })
);

// Delete access key
accessKeysRouter.delete('/:accessKey', validateParams(accessKeyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { accessKey } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if access key exists
    await adminService.getAccessKey(accessKey);

    // Prevent deletion of the current user's access key
    if (accessKey === req.user!.accessKey) {
      throw createError('Cannot delete your own access key', 400);
    }

    await adminService.deleteAccessKey(accessKey);
    
    logAuditEvent('DELETE_ACCESS_KEY', 'ACCESS_KEY', req.user!.accessKey, { 
      deletedAccessKey: accessKey 
    });
    
    res.json({ 
      message: 'Access key deleted successfully',
      accessKey,
    });
  } catch (error: any) {
    logAuditEvent('DELETE_ACCESS_KEY_FAILED', 'ACCESS_KEY', req.user!.accessKey, { 
      targetAccessKey: accessKey,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Access key not found', 404);
    }
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to delete access key', 500);
  }
}));

// Enable/Disable access key
accessKeysRouter.patch('/:accessKey/status', 
  validateParams(accessKeyParamsSchema),
  validate(Joi.object({ status: Joi.string().valid('enabled', 'disabled').required() })),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { status } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Prevent disabling the current user's access key
      if (accessKey === req.user!.accessKey && status === 'disabled') {
        throw createError('Cannot disable your own access key', 400);
      }

      const updatedKey = await adminService.updateAccessKey(accessKey, status);
      
      logAuditEvent(`${status.toUpperCase()}_ACCESS_KEY`, 'ACCESS_KEY', req.user!.accessKey, { 
        targetAccessKey: accessKey 
      });
      
      res.json({
        message: `Access key ${status} successfully`,
        accessKey: updatedKey,
      });
    } catch (error: any) {
      logAuditEvent(`${status.toUpperCase()}_ACCESS_KEY_FAILED`, 'ACCESS_KEY', req.user!.accessKey, { 
        targetAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Access key not found', 404);
      }
      throw createError(`Failed to ${status} access key`, 500);
    }
  })
);
