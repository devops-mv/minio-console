import express from 'express';
import Joi from 'joi';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validate, validateParams } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent, logger } from '../utils/logger';
import { User } from '../types';
import { createMinIOAdminService } from '../services/minioAdminService';
import crypto from 'crypto';

export const usersRouter = express.Router();


const createUserSchema = Joi.object({
  accessKey: Joi.string().min(3).max(20).pattern(/^[a-zA-Z0-9]+$/).optional(),
  policies: Joi.array().items(Joi.string()).optional(),
  groups: Joi.array().items(Joi.string()).optional(),
});

const updateUserSchema = Joi.object({
  status: Joi.string().valid('enabled', 'disabled').optional(),
  policies: Joi.array().items(Joi.string()).optional(),
  groups: Joi.array().items(Joi.string()).optional(),
});

const userParamsSchema = Joi.object({
  accessKey: Joi.string().required(),
});

const attachPolicySchema = Joi.object({
  policies: Joi.array().items(Joi.string()).min(1).required(),
});

const assignGroupsSchema = Joi.object({
  groups: Joi.array().items(Joi.string()).min(1).required(),
});

// Apply authentication middleware to all routes
usersRouter.use(authenticateToken);

// List all users
usersRouter.get('/', asyncHandler(async (req: AuthRequest, res: express.Response) => {
  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const usersList = await adminService.listUsers();
    
    logAuditEvent('LIST_USERS', 'USER', req.user!.accessKey);
    
    // Remove policies and groups from the list response (they're available in individual user details)
    const usersListSimple = usersList.map(user => ({
      accessKey: user.accessKey,
      status: user.status,
    }));
    
    res.json({
      users: usersListSimple,
      count: usersListSimple.length,
    });
  } catch (error: any) {
    logAuditEvent('LIST_USERS_FAILED', 'USER', req.user!.accessKey, { error: error.message });
    throw createError('Failed to list users', 500);
  }
}));

// Create a new user
usersRouter.post('/', validate(createUserSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { accessKey, policies = [], groups = [] } = req.body;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Generate access key if not provided
    const userAccessKey = accessKey || 'USER' + crypto.randomBytes(6).toString('hex').toUpperCase();
    
    // Generate a secure secret key
    const secretKey = crypto.randomBytes(20).toString('hex');
    
    // Check if user already exists by trying to get user info
    try {
      await adminService.getUserInfo(userAccessKey);
      throw createError('User already exists', 409);
    } catch (error: any) {
      // User doesn't exist, which is what we want
      if (!error.message.includes('User not found')) {
        throw error;
      }
    }

    const newUser = await adminService.createUser(userAccessKey, secretKey, policies, groups);
    
    logAuditEvent('CREATE_USER', 'USER', req.user!.accessKey, { 
      newUserAccessKey: userAccessKey,
      policies,
      groups 
    });
    
    res.status(201).json({
      message: 'User created successfully',
      user: {
        ...newUser,
        secretKey, // Include secret key in response for the user to save
      },
    });
  } catch (error: any) {
    logAuditEvent('CREATE_USER_FAILED', 'USER', req.user!.accessKey, { 
      userAccessKey: accessKey,
      error: error.message 
    });
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to create user', 500);
  }
}));

// Get user details
usersRouter.get('/:accessKey', validateParams(userParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { accessKey } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const user = await adminService.getUserInfo(accessKey);
    
    logAuditEvent('GET_USER', 'USER', req.user!.accessKey, { targetUserAccessKey: accessKey });
    
    res.json(user);
  } catch (error: any) {
    logAuditEvent('GET_USER_FAILED', 'USER', req.user!.accessKey, { 
      targetUserAccessKey: accessKey,
      error: error.message 
    });
    
    if (error.message.includes('User not found')) {
      throw createError('User not found', 404);
    }
    
    throw createError('Failed to get user', 500);
  }
}));

// Update user
usersRouter.put('/:accessKey', 
  validateParams(userParamsSchema),
  validate(updateUserSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { status, policies, groups } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Get existing user info
      const existingUser = await adminService.getUserInfo(accessKey);

      // Prevent disabling the current user
      if (accessKey === req.user!.accessKey && status === 'disabled') {
        throw createError('Cannot disable your own account', 400);
      }

      let updatedUser = existingUser;

      // Update status if provided
      if (status && status !== existingUser.status) {
        updatedUser = await adminService.updateUserStatus(accessKey, status);
      }

      // Update policies if provided
      if (policies !== undefined) {
        const currentPolicies = existingUser.policies || [];
        
        // Detach removed policies
        for (const policy of currentPolicies) {
          if (!policies.includes(policy)) {
            await adminService.detachUserPolicy(accessKey, policy);
          }
        }
        
        // Attach new policies
        for (const policy of policies) {
          if (!currentPolicies.includes(policy)) {
            await adminService.attachUserPolicy(accessKey, policy);
          }
        }
        
        updatedUser.policies = policies;
      }

      // Note: Group management would need additional implementation
      // MinIO groups are managed separately from user creation
      if (groups !== undefined) {
        updatedUser.groups = groups;
      }
      
      logAuditEvent('UPDATE_USER', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        changes: { status, policies, groups }
      });
      
      res.json({
        message: 'User updated successfully',
        user: updatedUser,
      });
    } catch (error: any) {
      logAuditEvent('UPDATE_USER_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to update user', 500);
    }
  })
);

// Delete user
usersRouter.delete('/:accessKey', validateParams(userParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { accessKey } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if user exists
    await adminService.getUserInfo(accessKey);

    // Prevent deletion of the current user
    if (accessKey === req.user!.accessKey) {
      throw createError('Cannot delete your own account', 400);
    }

    await adminService.deleteUser(accessKey);
    
    logAuditEvent('DELETE_USER', 'USER', req.user!.accessKey, { 
      deletedUserAccessKey: accessKey 
    });
    
    res.json({ 
      message: 'User deleted successfully',
      accessKey,
    });
  } catch (error: any) {
    logAuditEvent('DELETE_USER_FAILED', 'USER', req.user!.accessKey, { 
      targetUserAccessKey: accessKey,
      error: error.message 
    });
    
    if (error.message.includes('User not found')) {
      throw createError('User not found', 404);
    }
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to delete user', 500);
  }
}));

// Enable/Disable user
usersRouter.patch('/:accessKey/status', 
  validateParams(userParamsSchema),
  validate(Joi.object({ status: Joi.string().valid('enabled', 'disabled').required() })),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { status } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Prevent disabling the current user
      if (accessKey === req.user!.accessKey && status === 'disabled') {
        throw createError('Cannot disable your own account', 400);
      }

      const user = await adminService.updateUserStatus(accessKey, status);
      
      logAuditEvent(`${status.toUpperCase()}_USER`, 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey 
      });
      
      res.json({
        message: `User ${status} successfully`,
        user,
      });
    } catch (error: any) {
      logAuditEvent(`${status.toUpperCase()}_USER_FAILED`, 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError(`Failed to ${status} user`, 500);
    }
  })
);

// Attach policies to user
usersRouter.post('/:accessKey/policies', 
  validateParams(userParamsSchema),
  validate(attachPolicySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { policies } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const user = await adminService.getUserInfo(accessKey);
      
      // Attach new policies, avoiding duplicates
      const existingPolicies = user.policies || [];
      const policiesToAttach = policies.filter((policy: string) => !existingPolicies.includes(policy));
      
      for (const policy of policiesToAttach) {
        await adminService.attachUserPolicy(accessKey, policy);
      }
      
      // Update user object
      const newPolicies = [...new Set([...existingPolicies, ...policies])];
      user.policies = newPolicies;
      
      logAuditEvent('ATTACH_USER_POLICIES', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        attachedPolicies: policiesToAttach 
      });
      
      res.json({
        message: 'Policies attached successfully',
        user,
      });
    } catch (error: any) {
      logAuditEvent('ATTACH_USER_POLICIES_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to attach policies', 500);
    }
  })
);

// Detach policies from user
usersRouter.delete('/:accessKey/policies', 
  validateParams(userParamsSchema),
  validate(attachPolicySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { policies } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const user = await adminService.getUserInfo(accessKey);
      
      // Detach specified policies
      const existingPolicies = user.policies || [];
      const policiesToDetach = policies.filter((policy: string) => existingPolicies.includes(policy));
      
      for (const policy of policiesToDetach) {
        await adminService.detachUserPolicy(accessKey, policy);
      }
      
      // Update user object
      user.policies = existingPolicies.filter(policy => !policies.includes(policy));
      
      logAuditEvent('DETACH_USER_POLICIES', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        detachedPolicies: policiesToDetach 
      });
      
      res.json({
        message: 'Policies detached successfully',
        user,
      });
    } catch (error: any) {
      logAuditEvent('DETACH_USER_POLICIES_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to detach policies', 500);
    }
  })
);

// Change user password
const changePasswordSchema = Joi.object({
  newPassword: Joi.string().min(8).required(),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required(),
});

usersRouter.post('/:accessKey/change-password', 
  validateParams(userParamsSchema),
  validate(changePasswordSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { newPassword } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Check if user exists
      await adminService.getUserInfo(accessKey);

      // Delete and recreate user with new password (MinIO limitation)
      // First get user's current policies and groups
      const user = await adminService.getUserInfo(accessKey);
      const currentPolicies = user.policies || [];
      const currentGroups = user.groups || [];

      // Delete the user
      await adminService.deleteUser(accessKey);

      // Recreate with new password
      await adminService.createUser(accessKey, newPassword, currentPolicies, currentGroups);
      
      logAuditEvent('CHANGE_USER_PASSWORD', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey 
      });
      
      res.json({
        message: 'Password changed successfully',
      });
    } catch (error: any) {
      logAuditEvent('CHANGE_USER_PASSWORD_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to change password', 500);
    }
  })
);

// Assign groups to user
usersRouter.post('/:accessKey/groups', 
  validateParams(userParamsSchema),
  validate(assignGroupsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { groups } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Check if user exists
      const user = await adminService.getUserInfo(accessKey);
      
      // Add user to each group
      const assignedGroups: string[] = [];
      for (const groupName of groups) {
        try {
          await adminService.addMembersToGroup(groupName, [accessKey]);
          assignedGroups.push(groupName);
        } catch (error: any) {
          logger.error(`Error adding user to group ${groupName}:`, error);
          // Continue with other groups
        }
      }
      
      // Update user object with new groups
      const currentGroups = user.groups || [];
      user.groups = [...new Set([...currentGroups, ...assignedGroups])];
      
      logAuditEvent('ASSIGN_USER_GROUPS', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        assignedGroups 
      });
      
      res.json({
        message: 'Groups assigned successfully',
        user,
        assignedGroups,
      });
    } catch (error: any) {
      logAuditEvent('ASSIGN_USER_GROUPS_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to assign groups', 500);
    }
  })
);

// Remove user from groups
usersRouter.delete('/:accessKey/groups', 
  validateParams(userParamsSchema),
  validate(assignGroupsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;
    const { groups } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // Check if user exists
      const user = await adminService.getUserInfo(accessKey);
      
      // Remove user from each group
      const removedGroups: string[] = [];
      for (const groupName of groups) {
        try {
          await adminService.removeMembersFromGroup(groupName, [accessKey]);
          removedGroups.push(groupName);
        } catch (error: any) {
          logger.error(`Error removing user from group ${groupName}:`, error);
          // Continue with other groups
        }
      }
      
      // Update user object
      const currentGroups = user.groups || [];
      user.groups = currentGroups.filter(group => !removedGroups.includes(group));
      
      logAuditEvent('REMOVE_USER_GROUPS', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        removedGroups 
      });
      
      res.json({
        message: 'Groups removed successfully',
        user,
        removedGroups,
      });
    } catch (error: any) {
      logAuditEvent('REMOVE_USER_GROUPS_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to remove groups', 500);
    }
  })
);

// Get user's service accounts/access keys
usersRouter.get('/:accessKey/service-accounts', 
  validateParams(userParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { accessKey } = req.params;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      
      // For now, return the user as their own service account
      // In a real implementation, you'd have separate service account management
      const user = await adminService.getUserInfo(accessKey);
      const serviceAccounts = [{
        accessKey: user.accessKey,
        status: user.status,
        expiry: undefined,
        name: `Primary Access Key`,
        description: `Main access key for user ${user.accessKey}`,
      }];
      
      logAuditEvent('GET_USER_SERVICE_ACCOUNTS', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey 
      });
      
      res.json({
        serviceAccounts,
        count: serviceAccounts.length,
      });
    } catch (error: any) {
      logAuditEvent('GET_USER_SERVICE_ACCOUNTS_FAILED', 'USER', req.user!.accessKey, { 
        targetUserAccessKey: accessKey,
        error: error.message 
      });
      
      if (error.message.includes('User not found')) {
        throw createError('User not found', 404);
      }
      
      throw createError('Failed to get service accounts', 500);
    }
  })
);
