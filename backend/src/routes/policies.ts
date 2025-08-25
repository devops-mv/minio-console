import express from 'express';
import Joi from 'joi';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validate, validateParams } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent } from '../utils/logger';
import { Policy, PolicyStatement } from '../types';
import { createMinIOAdminService } from '../services/minioAdminService';

export const policiesRouter = express.Router();

// Default policies for reference (these should exist in MinIO)
const defaultPolicyNames = ['readwrite', 'readonly', 'writeonly'];

const policyStatementSchema = Joi.object({
  Effect: Joi.string().valid('Allow', 'Deny'),
  effect: Joi.string().valid('Allow', 'Deny'),
  Action: Joi.array().items(Joi.string()).min(1),
  action: Joi.array().items(Joi.string()).min(1),
  Resource: Joi.array().items(Joi.string()).min(1),
  resource: Joi.array().items(Joi.string()).min(1),
  Condition: Joi.object().optional(),
  condition: Joi.object().optional(),
}).or('Effect', 'effect').or('Action', 'action').or('Resource', 'resource');

const createPolicySchema = Joi.object({
  name: Joi.string().min(1).max(64).pattern(/^[a-zA-Z0-9\-_]+$/).required(),
  version: Joi.string().default('2012-10-17'),
  statement: Joi.array().items(policyStatementSchema).min(1).required(),
});

const updatePolicySchema = Joi.object({
  version: Joi.string().optional(),
  statement: Joi.array().items(policyStatementSchema).min(1).optional(),
});

const policyParamsSchema = Joi.object({
  policyName: Joi.string().required(),
});

// Apply authentication middleware to all routes
policiesRouter.use(authenticateToken);

// List all policies
policiesRouter.get('/', asyncHandler(async (req: AuthRequest, res: express.Response) => {
  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const policiesList = await adminService.listPolicies();
    
    logAuditEvent('LIST_POLICIES', 'POLICY', req.user!.accessKey);
    
    res.json({
      policies: policiesList,
      count: policiesList.length,
    });
  } catch (error: any) {
    logAuditEvent('LIST_POLICIES_FAILED', 'POLICY', req.user!.accessKey, { error: error.message });
    throw createError('Failed to list policies', 500);
  }
}));

// Create a new policy
policiesRouter.post('/', validate(createPolicySchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { name, version, statement } = req.body;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if policy already exists
    try {
      await adminService.getPolicy(name);
      throw createError('Policy already exists', 409);
    } catch (error: any) {
      // Policy doesn't exist, which is what we want
      if (!error.message.includes('not found')) {
        throw error;
      }
    }

    const newPolicy = await adminService.createPolicy(name, version || '2012-10-17', statement);
    
    logAuditEvent('CREATE_POLICY', 'POLICY', req.user!.accessKey, { 
      policyName: name,
      statementCount: statement.length 
    });
    
    res.status(201).json({
      message: 'Policy created successfully',
      policy: newPolicy,
    });
  } catch (error: any) {
    logAuditEvent('CREATE_POLICY_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName: name,
      error: error.message 
    });
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to create policy', 500);
  }
}));

// Get policy details
policiesRouter.get('/:policyName', validateParams(policyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { policyName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const policy = await adminService.getPolicy(policyName);
    
    logAuditEvent('GET_POLICY', 'POLICY', req.user!.accessKey, { policyName });
    
    res.json(policy);
  } catch (error: any) {
    logAuditEvent('GET_POLICY_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Policy not found', 404);
    }
    throw createError('Failed to get policy', 500);
  }
}));

// Update policy
policiesRouter.put('/:policyName', 
  validateParams(policyParamsSchema),
  validate(updatePolicySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { policyName } = req.params;
    const { version, statement } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Get existing policy
      const existingPolicy = await adminService.getPolicy(policyName);

      // Check if it's a default policy
      if (defaultPolicyNames.includes(policyName)) {
        throw createError('Cannot modify default policies', 400);
      }

      const updatedPolicy = await adminService.updatePolicy(
        policyName,
        version || existingPolicy.version,
        statement || existingPolicy.statement
      );
      
      logAuditEvent('UPDATE_POLICY', 'POLICY', req.user!.accessKey, { 
        policyName,
        changes: { version, statementCount: statement?.length }
      });
      
      res.json({
        message: 'Policy updated successfully',
        policy: updatedPolicy,
      });
    } catch (error: any) {
      logAuditEvent('UPDATE_POLICY_FAILED', 'POLICY', req.user!.accessKey, { 
        policyName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Policy not found', 404);
      }
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to update policy', 500);
    }
  })
);

// Delete policy
policiesRouter.delete('/:policyName', validateParams(policyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { policyName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if policy exists
    await adminService.getPolicy(policyName);

    // Check if it's a default policy
    if (defaultPolicyNames.includes(policyName)) {
      throw createError('Cannot delete default policies', 400);
    }

    await adminService.deletePolicy(policyName);
    
    logAuditEvent('DELETE_POLICY', 'POLICY', req.user!.accessKey, { 
      policyName 
    });
    
    res.json({ 
      message: 'Policy deleted successfully',
      policyName,
    });
  } catch (error: any) {
    logAuditEvent('DELETE_POLICY_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Policy not found', 404);
    }
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to delete policy', 500);
  }
}));

// Get policy users
policiesRouter.get('/:policyName/users', validateParams(policyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { policyName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const users = await adminService.listUsers();
    
    // Filter users that have this policy
    const policyUsers = users.filter(user => 
      user.policies && user.policies.includes(policyName)
    );
    
    logAuditEvent('GET_POLICY_USERS', 'POLICY', req.user!.accessKey, { policyName });
    
    res.json({
      users: policyUsers.map(user => ({
        accessKey: user.accessKey,
        status: user.status,
      })),
      count: policyUsers.length,
    });
  } catch (error: any) {
    logAuditEvent('GET_POLICY_USERS_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName,
      error: error.message 
    });
    throw createError('Failed to get policy users', 500);
  }
}));

// Get policy groups
policiesRouter.get('/:policyName/groups', validateParams(policyParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { policyName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const groupNames = await adminService.listGroups();
    
    // Get group names that have this policy
    const policyGroupNames = [];
    for (const groupName of groupNames) {
      try {
        const group = await adminService.getGroup(groupName);
        if (group.policies && group.policies.includes(policyName)) {
          policyGroupNames.push(groupName);
        }
      } catch (error) {
        // Skip groups that can't be fetched
        continue;
      }
    }
    
    logAuditEvent('GET_POLICY_GROUPS', 'POLICY', req.user!.accessKey, { policyName });
    
    res.json({
      groups: policyGroupNames,
      count: policyGroupNames.length,
    });
  } catch (error: any) {
    logAuditEvent('GET_POLICY_GROUPS_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName,
      error: error.message 
    });
    throw createError('Failed to get policy groups', 500);
  }
}));

// Validate policy JSON
policiesRouter.post('/validate', validate(createPolicySchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { name, version, statement } = req.body;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const validation = await adminService.validatePolicy(name, version, statement);

    logAuditEvent('VALIDATE_POLICY', 'POLICY', req.user!.accessKey, { 
      policyName: name,
      valid: validation.valid 
    });

    res.json({
      valid: validation.valid,
      errors: validation.errors,
      policy: { name, version, statement },
    });
  } catch (error: any) {
    logAuditEvent('VALIDATE_POLICY_FAILED', 'POLICY', req.user!.accessKey, { 
      policyName: name,
      error: error.message 
    });
    throw createError('Failed to validate policy', 500);
  }
}));
