import express from 'express';
import Joi from 'joi';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validate, validateParams } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent } from '../utils/logger';
import { Group } from '../types';
import { createMinIOAdminService } from '../services/minioAdminService';

export const groupsRouter = express.Router();

const createGroupSchema = Joi.object({
  name: Joi.string().min(1).max(64).pattern(/^[a-zA-Z0-9\-_]+$/).required(),
  description: Joi.string().optional(),
  members: Joi.array().items(Joi.string()).optional().default([]),
  policies: Joi.array().items(Joi.string()).optional().default([]),
});

const updateGroupSchema = Joi.object({
  description: Joi.string().optional(),
  policies: Joi.array().items(Joi.string()).optional(),
});

const groupParamsSchema = Joi.object({
  groupName: Joi.string().required(),
});

const manageMembersSchema = Joi.object({
  members: Joi.array().items(Joi.string()).min(1).required(),
});

const managePoliciesSchema = Joi.object({
  policies: Joi.array().items(Joi.string()).min(1).required(),
});

// Apply authentication middleware to all routes
groupsRouter.use(authenticateToken);

// List all groups
groupsRouter.get('/', asyncHandler(async (req: AuthRequest, res: express.Response) => {
  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const groupNames = await adminService.listGroups();
    
    logAuditEvent('LIST_GROUPS', 'GROUP', req.user!.accessKey);
    
    res.json({
      groups: groupNames,
      count: groupNames.length,
    });
  } catch (error: any) {
    logAuditEvent('LIST_GROUPS_FAILED', 'GROUP', req.user!.accessKey, { error: error.message });
    throw createError('Failed to list groups', 500);
  }
}));

// Create a new group
groupsRouter.post('/', validate(createGroupSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { name, description, members = [], policies = [] } = req.body;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if group already exists
    try {
      await adminService.getGroup(name);
      throw createError('Group already exists', 409);
    } catch (error: any) {
      // Group doesn't exist, which is what we want
      if (!error.message.includes('not found')) {
        throw error;
      }
    }

    const newGroup = await adminService.createGroup(name, description, members, policies);
    
    logAuditEvent('CREATE_GROUP', 'GROUP', req.user!.accessKey, { 
      groupName: name,
      memberCount: members.length,
      policyCount: policies.length 
    });
    
    res.status(201).json({
      message: 'Group created successfully',
      group: newGroup,
    });
  } catch (error: any) {
    logAuditEvent('CREATE_GROUP_FAILED', 'GROUP', req.user!.accessKey, { 
      groupName: name,
      error: error.message 
    });
    
    if (error.statusCode) {
      throw error;
    }
    throw createError('Failed to create group', 500);
  }
}));

// Get group details
groupsRouter.get('/:groupName', validateParams(groupParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { groupName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    const group = await adminService.getGroup(groupName);
    
    logAuditEvent('GET_GROUP', 'GROUP', req.user!.accessKey, { groupName });
    
    res.json(group);
  } catch (error: any) {
    logAuditEvent('GET_GROUP_FAILED', 'GROUP', req.user!.accessKey, { 
      groupName,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Group not found', 404);
    }
    throw createError('Failed to get group', 500);
  }
}));

// Update group
groupsRouter.put('/:groupName', 
  validateParams(groupParamsSchema),
  validate(updateGroupSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { groupName } = req.params;
    const { description, policies } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedGroup = await adminService.updateGroup(groupName, description, policies);
      
      logAuditEvent('UPDATE_GROUP', 'GROUP', req.user!.accessKey, { 
        groupName,
        changes: { description, policyCount: policies?.length }
      });
      
      res.json({
        message: 'Group updated successfully',
        group: updatedGroup,
      });
    } catch (error: any) {
      logAuditEvent('UPDATE_GROUP_FAILED', 'GROUP', req.user!.accessKey, { 
        groupName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Group not found', 404);
      }
      throw createError('Failed to update group', 500);
    }
  })
);

// Delete group
groupsRouter.delete('/:groupName', validateParams(groupParamsSchema), asyncHandler(async (req: AuthRequest, res: express.Response) => {
  const { groupName } = req.params;

  try {
    const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
    
    // Check if group exists and get member count for audit
    const group = await adminService.getGroup(groupName);

    await adminService.deleteGroup(groupName);
    
    logAuditEvent('DELETE_GROUP', 'GROUP', req.user!.accessKey, { 
      groupName,
      memberCount: group.members.length 
    });
    
    res.json({ 
      message: 'Group deleted successfully',
      groupName,
    });
  } catch (error: any) {
    logAuditEvent('DELETE_GROUP_FAILED', 'GROUP', req.user!.accessKey, { 
      groupName,
      error: error.message 
    });
    
    if (error.message.includes('not found')) {
      throw createError('Group not found', 404);
    }
    throw createError('Failed to delete group', 500);
  }
}));

// Add members to group
groupsRouter.post('/:groupName/members', 
  validateParams(groupParamsSchema),
  validate(manageMembersSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { groupName } = req.params;
    const { members } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedGroup = await adminService.addMembersToGroup(groupName, members);
      
      logAuditEvent('ADD_GROUP_MEMBERS', 'GROUP', req.user!.accessKey, { 
        groupName,
        addedMembers: members,
        totalMembers: updatedGroup.members.length 
      });
      
      res.json({
        message: 'Members added to group successfully',
        group: updatedGroup,
      });
    } catch (error: any) {
      logAuditEvent('ADD_GROUP_MEMBERS_FAILED', 'GROUP', req.user!.accessKey, { 
        groupName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Group not found', 404);
      }
      throw createError('Failed to add members to group', 500);
    }
  })
);

// Remove members from group
groupsRouter.delete('/:groupName/members', 
  validateParams(groupParamsSchema),
  validate(manageMembersSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { groupName } = req.params;
    const { members } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedGroup = await adminService.removeMembersFromGroup(groupName, members);
      
      logAuditEvent('REMOVE_GROUP_MEMBERS', 'GROUP', req.user!.accessKey, { 
        groupName,
        removedMembers: members,
        remainingMembers: updatedGroup.members.length 
      });
      
      res.json({
        message: 'Members removed from group successfully',
        group: updatedGroup,
      });
    } catch (error: any) {
      logAuditEvent('REMOVE_GROUP_MEMBERS_FAILED', 'GROUP', req.user!.accessKey, { 
        groupName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Group not found', 404);
      }
      throw createError('Failed to remove members from group', 500);
    }
  })
);

// Attach policies to group
groupsRouter.post('/:groupName/policies', 
  validateParams(groupParamsSchema),
  validate(managePoliciesSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { groupName } = req.params;
    const { policies } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedGroup = await adminService.attachPoliciesToGroup(groupName, policies);
      
      logAuditEvent('ATTACH_GROUP_POLICIES', 'GROUP', req.user!.accessKey, { 
        groupName,
        attachedPolicies: policies,
        totalPolicies: updatedGroup.policies?.length || 0 
      });
      
      res.json({
        message: 'Policies attached to group successfully',
        group: updatedGroup,
      });
    } catch (error: any) {
      logAuditEvent('ATTACH_GROUP_POLICIES_FAILED', 'GROUP', req.user!.accessKey, { 
        groupName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Group not found', 404);
      }
      throw createError('Failed to attach policies to group', 500);
    }
  })
);

// Detach policies from group
groupsRouter.delete('/:groupName/policies', 
  validateParams(groupParamsSchema),
  validate(managePoliciesSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { groupName } = req.params;
    const { policies } = req.body;

    try {
      const adminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);
      const updatedGroup = await adminService.detachPoliciesFromGroup(groupName, policies);
      
      logAuditEvent('DETACH_GROUP_POLICIES', 'GROUP', req.user!.accessKey, { 
        groupName,
        detachedPolicies: policies,
        remainingPolicies: updatedGroup.policies?.length || 0 
      });
      
      res.json({
        message: 'Policies detached from group successfully',
        group: updatedGroup,
      });
    } catch (error: any) {
      logAuditEvent('DETACH_GROUP_POLICIES_FAILED', 'GROUP', req.user!.accessKey, { 
        groupName,
        error: error.message 
      });
      
      if (error.message.includes('not found')) {
        throw createError('Group not found', 404);
      }
      throw createError('Failed to detach policies from group', 500);
    }
  })
);
