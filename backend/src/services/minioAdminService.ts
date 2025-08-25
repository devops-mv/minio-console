import { exec } from 'child_process';
import { promisify } from 'util';
import * as Minio from 'minio';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { createMinIOClient } from '../config/minio';
import { logger } from '../utils/logger';
import { User, BucketInfo, ObjectInfo, AccessKey, Policy, Group } from '../types';
import { Readable } from 'stream';

const execAsync = promisify(exec);

export interface MinIOAdminConfig {
  endpoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
}

export class MinIOAdminService {
  private config: MinIOAdminConfig;
  private aliasName: string;
  private mcConfigured: boolean = false;
  private minioClient: Minio.Client;
  private useFallbackCommand: boolean = false;

  constructor(config: MinIOAdminConfig) {
    this.config = config;
    this.aliasName = config.accessKey;
    this.minioClient = createMinIOClient({
      accessKey: config.accessKey,
      secretKey: config.secretKey
    });
  }

  private async ensureMcConfigured(): Promise<void> {
    if (this.mcConfigured) return;

    try {
      const protocol = this.config.useSSL ? 'https' : 'http';
      const url = `${protocol}://${this.config.endpoint}:${this.config.port}`;
      
      // Configure mc alias
      const configCmd = `mc alias set ${this.aliasName} ${url} ${this.config.accessKey} ${this.config.secretKey}`;
      await execAsync(configCmd);
      
      this.mcConfigured = true;
    } catch (error) {
      logger.error('Failed to configure mc client:', error);
      throw new Error('Failed to configure MinIO admin client');
    }
  }

  private async executeMcCommand(command: string): Promise<string> {
    await this.ensureMcConfigured();
    
    try {
      const { stdout, stderr } = await execAsync(command);
      if (stderr && !stderr.includes('mc:') && !stderr.includes('Successfully')) {
        logger.warn('mc command stderr:', stderr);
      }
      return stdout;
    } catch (error: any) {
      logger.error(`Failed to execute mc command: ${command}`, error);
      throw new Error(`MinIO command failed: ${error.message}`);
    }
  }

  private async fetchAccessKeyData(accessKey: string): Promise<{
    status?: 'enabled' | 'disabled';
    name?: string;
    description?: string;
    policy?: string;
    expiry?: Date;
  }> {
    // If we already know the fallback command works, use it directly. This is for older minio servers.
    if (this.useFallbackCommand) {
      try {
        // Deprecated command for older minio servers.
        const fallbackOutput = await this.executeMcCommand(`mc admin user svcacct info ${this.aliasName} ${accessKey} --json`);
        const fallbackInfo = JSON.parse(fallbackOutput);
        
        if (fallbackInfo.status === 'success') {
          return {
            status: fallbackInfo.accountStatus === 'on' ? 'enabled' : 'disabled',
            name: fallbackInfo.name || undefined,
            description: fallbackInfo.description || undefined,
            policy: fallbackInfo.policy ? JSON.stringify(fallbackInfo.policy) : undefined,
            expiry: undefined,
          };
        }
      } catch (error) {
        logger.warn(`Fallback command failed for access key ${accessKey}:`, error);
      }
      return {};
    }

    // Try the primary command first
    try {
      const output = await this.executeMcCommand(`mc admin accesskey info ${this.aliasName} ${accessKey} --json`);
      const keyInfo = JSON.parse(output);
      
      if (keyInfo.status === 'success') {
        return {
          status: keyInfo.accountStatus && keyInfo.accountStatus !== '' ? (keyInfo.accountStatus === 'on' ? 'enabled' : 'disabled') : undefined,
          name: keyInfo.name || undefined,
          description: keyInfo.description || undefined,
          policy: keyInfo.impliedPolicy ? 'Inherited from user' : keyInfo.policy ? JSON.stringify(keyInfo.policy) : 'Inherited from user',
          expiry: keyInfo.expiration && keyInfo.expiration !== '1970-01-01T00:00:00Z' ? new Date(keyInfo.expiration) : undefined,
        };
      }
    } catch (error) {
      // Primary command failed, switch to fallback for future requests
      this.useFallbackCommand = true;
      logger.info('Switching to fallback command for access key info');
      
      // Call the method again, which will now use the fallback command
      return await this.fetchAccessKeyData(accessKey);
    }
    
    return {};
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.executeMcCommand(`mc admin info ${this.aliasName}`);
      return true;
    } catch (error) {
      logger.error('MinIO admin connection test failed:', error);
      return false;
    }
  }

  async listUsers(): Promise<User[]> {
    try {
      const output = await this.executeMcCommand(`mc admin user ls ${this.aliasName} --json`);
      const users: User[] = [];
      
      if (!output.trim()) {
        return users; // No users
      }
      
      // Parse line-by-line JSON output
      const lines = output.trim().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const userInfo = JSON.parse(line);
          if (userInfo.accessKey && userInfo.accessKey !== this.config.accessKey) {
            // Skip the admin user itself
            users.push({
              accessKey: userInfo.accessKey,
              status: userInfo.userStatus || userInfo.status || 'enabled',
              policies: userInfo.policyName ? userInfo.policyName.split(',') : [],
              groups: (userInfo.memberOf || []).map((group: any) => group.name),
            });
          }
        } catch (parseError) {
          logger.warn('Failed to parse user line:', line, parseError);
        }
      }

      return users;
    } catch (error) {
      logger.error('Failed to list users via mc admin:', error);
      throw new Error('Failed to retrieve users from MinIO');
    }
  }

  async createUser(
    accessKey: string,
    secretKey: string,
    policies: string[] = [],
    groups: string[] = []
  ): Promise<User> {
    try {
      // Create the user
      await this.executeMcCommand(`mc admin user add ${this.aliasName} ${accessKey} ${secretKey}`);

      // Attach policies if provided
      for (const policy of policies) {
        try {
          await this.attachUserPolicy(accessKey, policy);
        } catch (error) {
          logger.warn(`Failed to attach policy ${policy} to user ${accessKey}:`, error);
        }
      }

      // Add to groups if provided
      for (const group of groups) {
        try {
          await this.addUserToGroup(accessKey, group);
        } catch (error) {
          logger.warn(`Failed to add user ${accessKey} to group ${group}:`, error);
        }
      }

      const newUser: User = {
        accessKey,
        status: 'enabled',
        policies,
        groups,
      };

      logger.info(`MinIO user created via mc: ${accessKey}`);
      return newUser;
    } catch (error) {
      logger.error(`Failed to create MinIO user ${accessKey} via mc:`, error);
      throw new Error(`Failed to create user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getUserInfo(accessKey: string): Promise<User> {
    try {
      const output = await this.executeMcCommand(`mc admin user info ${this.aliasName} ${accessKey} --json`);
      const userInfo = JSON.parse(output);

      return {
        accessKey,
        status: userInfo.userStatus || userInfo.status || 'enabled',
        policies: userInfo.policyName ? userInfo.policyName.split(',') : [],
        groups: (userInfo.memberOf || []).map((group: any) => 
          typeof group === 'string' ? group : group.name || group
        ),
      };
    } catch (error) {
      logger.error(`Failed to get MinIO user info for ${accessKey} via mc:`, error);
      throw new Error('User not found');
    }
  }

  async updateUserStatus(accessKey: string, status: 'enabled' | 'disabled'): Promise<User> {
    try {
      const command = status === 'enabled' 
        ? `mc admin user enable ${this.aliasName} ${accessKey}`
        : `mc admin user disable ${this.aliasName} ${accessKey}`;
      
      await this.executeMcCommand(command);
      return await this.getUserInfo(accessKey);
    } catch (error) {
      logger.error(`Failed to update MinIO user status for ${accessKey} via mc:`, error);
      throw new Error(`Failed to update user status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deleteUser(accessKey: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin user rm ${this.aliasName} ${accessKey}`);
      logger.info(`MinIO user deleted via mc: ${accessKey}`);
    } catch (error) {
      logger.error(`Failed to delete MinIO user ${accessKey} via mc:`, error);
      throw new Error(`Failed to delete user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async attachUserPolicy(accessKey: string, policyName: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin policy attach ${this.aliasName} ${policyName} --user=${accessKey}`);
      logger.info(`Policy ${policyName} attached to user ${accessKey} via mc`);
    } catch (error) {
      logger.error(`Failed to attach policy ${policyName} to user ${accessKey} via mc:`, error);
      throw new Error(`Failed to attach policy: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async detachUserPolicy(accessKey: string, policyName: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin policy detach ${this.aliasName} ${policyName} --user=${accessKey}`);
      logger.info(`Policy ${policyName} detached from user ${accessKey} via mc`);
    } catch (error) {
      logger.error(`Failed to detach policy ${policyName} from user ${accessKey} via mc:`, error);
      throw new Error(`Failed to detach policy: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async addUserToGroup(accessKey: string, groupName: string): Promise<void> {
    try {
      // First, try to get current group members
      let currentMembers: string[] = [];
      try {
        const output = await this.executeMcCommand(`mc admin group info ${this.aliasName} ${groupName} --json`);
        const groupInfo = JSON.parse(output);
        currentMembers = groupInfo.members || [];
      } catch {
        // Group might not exist, we'll create it when adding the user
        logger.info(`Group ${groupName} doesn't exist, will be created`);
      }

      // Add user to the group
      const allMembers = [...new Set([...currentMembers, accessKey])];
      if (allMembers.length === 1) {
        // Creating new group with this user
        await this.executeMcCommand(`mc admin group add ${this.aliasName} ${groupName} ${accessKey}`);
      } else {
        // Adding to existing group
        await this.executeMcCommand(`mc admin group add ${this.aliasName} ${groupName} ${allMembers.join(' ')}`);
      }
      logger.info(`User ${accessKey} added to group ${groupName} via mc`);
    } catch (error) {
      logger.error(`Failed to add user ${accessKey} to group ${groupName} via mc:`, error);
      throw new Error(`Failed to add user to group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async removeUserFromGroup(accessKey: string, groupName: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin group remove ${this.aliasName} ${groupName} ${accessKey}`);
      logger.info(`User ${accessKey} removed from group ${groupName} via mc`);
    } catch (error) {
      logger.error(`Failed to remove user ${accessKey} from group ${groupName} via mc:`, error);
      throw new Error(`Failed to remove user from group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getCurrentUserPolicy(): Promise<any> {
    try {
      // Check if current user is root user by comparing with alias list
      const aliasOutput = await this.executeMcCommand(`mc alias list ${this.aliasName} --json`);
      const aliasInfo = JSON.parse(aliasOutput);
      
      if (aliasInfo.accessKey === this.config.accessKey) {
        const policyOutput = await this.executeMcCommand(`mc admin policy info ${this.aliasName} consoleAdmin --json`);
        const policyInfo = JSON.parse(policyOutput);
        
        return {
          "Version": policyInfo.policyInfo.Policy.Version || "2012-10-17",
          "Statement": policyInfo.policyInfo.Policy.Statement || []
        };
      } else {
        // Not root user, use existing getUserInfo flow
        const userInfo = await this.getUserInfo(this.config.accessKey);
        
        if (!userInfo.policies || userInfo.policies.length === 0) {
          // Return default admin policy if no specific policies attached
          return {
            "Version": "2012-10-17",
            "Statement": [
              {
                "Effect": "Allow",
                "Action": ["admin:*"]
              },
              {
                "Effect": "Allow",
                "Action": ["kms:*"]
              },
              {
                "Effect": "Allow",
                "Action": ["s3:*"]
              }
            ]
          };
        }

        // Get the first attached policy (assuming user has one main policy)
        const policyName = userInfo.policies[0];
        const policy = await this.getPolicy(policyName);
        
        return {
          "Version": policy.version || "2012-10-17",
          "Statement": policy.statement || []
        };
      }
    } catch (error) {
      logger.error('Failed to get current user policy:', error);
      // Return default admin policy as fallback
      return {
        "Version": "2012-10-17",
        "Statement": [
          {
            "Effect": "Allow",
            "Action": ["admin:*"]
          },
          {
            "Effect": "Allow",
            "Action": ["kms:*"]
          },
          {
            "Effect": "Allow",
            "Action": ["s3:*"]
          }
        ]
      };
    }
  }

  // Access Key Management Functions
  async listAccessKeys(): Promise<AccessKey[]> {
    try {
      const output = await this.executeMcCommand(`mc admin accesskey ls ${this.aliasName} --self --json --svcacc-only`);
      const accessKeys: AccessKey[] = [];
      
      if (!output.trim()) {
        return accessKeys;
      }
      
      const lines = output.trim().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const userInfo = JSON.parse(line);
          
          // Only show service accounts for the current user
          if (userInfo.svcaccs && Array.isArray(userInfo.svcaccs)) {
            for (const svcacc of userInfo.svcaccs) {
              if (svcacc.accessKey) {
                try {
                  const keyData = await this.fetchAccessKeyData(svcacc.accessKey);
                  const parsedPolicy = JSON.parse(keyData.policy || 'null');
                  
                  accessKeys.push({
                    accessKey: svcacc.accessKey,
                    name: keyData.name || undefined,
                    description: keyData.description || undefined,
                    status: keyData.status || (svcacc.accountStatus === 'on' ? 'enabled' : 'disabled'),
                    policy: parsedPolicy?.Statement ? JSON.stringify(parsedPolicy) : 'Inherited from user',
                    expiry: keyData.expiry || (svcacc.expiration && svcacc.expiration !== '1970-01-01T00:00:00Z' ? new Date(svcacc.expiration) : undefined),
                  });
                } catch (error) {
                  // If fetching detailed info fails, use basic info from user list
                  accessKeys.push({
                    accessKey: svcacc.accessKey,
                    status: svcacc.accountStatus === 'on' ? 'enabled' : 'disabled',
                    description: undefined,
                    policy: svcacc.impliedPolicy ? 'Inherited from user' : undefined,
                    expiry: svcacc.expiration && svcacc.expiration !== '1970-01-01T00:00:00Z' ? new Date(svcacc.expiration) : undefined,
                  });
                }
              }
            }
          }
        } catch (parseError) {
          logger.warn('Failed to parse access key line:', line, parseError);
        }
      }
      
      return accessKeys;
    } catch (error) {
      logger.error('Failed to list access keys via mc admin:', error);
      throw new Error('Failed to retrieve access keys from MinIO');
    }
  }

  async createAccessKey(name: string, description?: string, expiry?: Date, policy?: string): Promise<AccessKey> {
    let tempPolicyFile: string | null = null;
    try {
      let command = `mc admin accesskey create ${this.aliasName} --name "${name}"`;
      
      if (description) {
        command += ` --description "${description}"`;
      }
      
      if (expiry) {
        const expiryStr = expiry.toISOString().split('T')[0];
        command += ` --expiry ${expiryStr}`;
      }
      
      if (policy) {
        // Create temporary policy file
        tempPolicyFile = path.join(os.tmpdir(), `policy_${name}_${Date.now()}.json`);
        fs.writeFileSync(tempPolicyFile, policy);
        
        command += ` --policy "${tempPolicyFile}"`;
      }
      
      const output = await this.executeMcCommand(command);
      
      const lines = output.trim().split('\n');
      let newAccessKey = '';
      let newSecretKey = '';
      
      for (const line of lines) {
        if (line.includes('Access Key:')) {
          newAccessKey = line.split('Access Key:')[1].trim();
        } else if (line.includes('Secret Key:')) {
          newSecretKey = line.split('Secret Key:')[1].trim();
        }
      }
      
      if (!newAccessKey || !newSecretKey) {
        throw new Error('Failed to parse access key and secret key from output');
      }
      
      const accessKey: AccessKey = {
        accessKey: newAccessKey,
        secretKey: newSecretKey,
        status: 'enabled',
        description,
        expiry,
        policy,
      };

      logger.info(`MinIO access key created via mc: ${newAccessKey}`);
      return accessKey;
    } catch (error) {
      logger.error('Failed to create MinIO access key via mc:', error);
      throw new Error(`Failed to create access key: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      // Clean up temporary policy file
      if (tempPolicyFile) {
        try {
          fs.unlinkSync(tempPolicyFile);
        } catch (cleanupError) {
          logger.warn(`Failed to clean up temporary policy file ${tempPolicyFile}:`, cleanupError);
        }
      }
    }
  }

  async getAccessKey(accessKey: string): Promise<AccessKey> {
    try {
      const keyData = await this.fetchAccessKeyData(accessKey);
      
      return {
        accessKey,
        status: keyData.status || 'enabled',
        description: keyData.description || undefined,
        policy: keyData.policy || undefined,
        expiry: keyData.expiry || undefined,
        secretKey: undefined,
      };
    } catch (error) {
      logger.error(`Failed to get MinIO access key ${accessKey}:`, error);
      throw new Error('Access key not found');
    }
  }

  async updateAccessKey(accessKey: string, status?: 'enabled' | 'disabled', name?: string, description?: string, policy?: string, expiry?: Date): Promise<AccessKey> {
    try {
      // Update status if provided
      if (status) {
        if (status === 'disabled') {
          await this.executeMcCommand(`mc admin accesskey disable ${this.aliasName} ${accessKey}`);
        } else {
          await this.executeMcCommand(`mc admin accesskey enable ${this.aliasName} ${accessKey}`);
        }
      }

      // Update description, policy, and/or expiry using edit command
      if (name || description || policy || expiry) {
        const currentKey = await this.getAccessKey(accessKey);
        let command = `mc admin accesskey edit ${this.aliasName} ${accessKey}`;
        let tempPolicyFile: string | null = null;

        try {
          if (name) {
            command += ` --name "${name}"`;
          }
          
          if (description) {
            command += ` --description "${description}"`;
          }
          
          if (policy) {
            // Create temporary policy file
            tempPolicyFile = path.join(os.tmpdir(), `policy_${accessKey}_${Date.now()}.json`);
            fs.writeFileSync(tempPolicyFile, policy);
            
            command += ` --policy "${tempPolicyFile}"`;
          }
          
          if (expiry) {
            command += ` --expiry ${expiry.toISOString()}`;
          } else {
            command += ` --expiry 1970-01-01T00:00:00Z`;
          }
          
          // Only execute edit command if there are actual changes
          if (name !== currentKey.name ||
              description !== currentKey.description || 
              policy !== currentKey.policy || 
              (expiry && currentKey.expiry && expiry.getTime() !== currentKey.expiry.getTime())) {
            await this.executeMcCommand(command);
          }
        } finally {
          // Clean up temporary policy file
          if (tempPolicyFile) {
            try {
              fs.unlinkSync(tempPolicyFile);
            } catch (cleanupError) {
              logger.warn(`Failed to clean up temporary policy file ${tempPolicyFile}:`, cleanupError);
            }
          }
        }
      }
      
      return await this.getAccessKey(accessKey);
    } catch (error) {
      logger.error(`Failed to update MinIO access key ${accessKey} via mc:`, error);
      throw new Error(`Failed to update access key: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deleteAccessKey(accessKey: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin accesskey remove ${this.aliasName} ${accessKey}`);
      logger.info(`MinIO access key deleted via mc: ${accessKey}`);
    } catch (error) {
      logger.error(`Failed to delete MinIO access key ${accessKey} via mc:`, error);
      throw new Error(`Failed to delete access key: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Policy Management Functions
  async listPolicies(): Promise<Policy[]> {
    try {
      const output = await this.executeMcCommand(`mc admin policy ls ${this.aliasName} --json`);
      const policies: Policy[] = [];
      
      if (!output.trim()) {
        return policies; // No policies
      }
      
      // Parse line-by-line JSON output
      const lines = output.trim().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const policyInfo = JSON.parse(line);
          if (policyInfo.policy) {
            policies.push({
              name: policyInfo.policy,
              version: '2012-10-17',
              statement: [], // MinIO doesn't return full policy content in list
            });
          }
        } catch (parseError) {
          logger.warn('Failed to parse policy line:', line, parseError);
        }
      }

      return policies;
    } catch (error) {
      logger.error('Failed to list policies via mc admin:', error);
      throw new Error('Failed to retrieve policies from MinIO');
    }
  }

  async createPolicy(name: string, version: string, statement: any[]): Promise<Policy> {
    try {
      const policyDocument = {
        Version: version,
        Statement: statement,
      };
      
      // Create a temporary file with the policy content
      const fs = require('fs');
      const path = require('path');
      const os = require('os');
      const tempFile = path.join(os.tmpdir(), `policy-${name}-${Date.now()}.json`);
      
      fs.writeFileSync(tempFile, JSON.stringify(policyDocument, null, 2));
      
      try {
        await this.executeMcCommand(`mc admin policy create ${this.aliasName} ${name} ${tempFile}`);
        
        const newPolicy: Policy = {
          name,
          version,
          statement,
        };
        
        logger.info(`MinIO policy created via mc: ${name}`);
        return newPolicy;
      } finally {
        // Clean up temp file
        try {
          fs.unlinkSync(tempFile);
        } catch (cleanupError) {
          logger.warn('Failed to clean up temporary policy file:', cleanupError);
        }
      }
    } catch (error) {
      logger.error(`Failed to create MinIO policy ${name} via mc:`, error);
      throw new Error(`Failed to create policy: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getPolicy(policyName: string): Promise<Policy> {
    try {
      const output = await this.executeMcCommand(`mc admin policy info ${this.aliasName} ${policyName} --json`);
      const response = JSON.parse(output);
      
      if (response.status !== 'success' || !response.policyInfo?.Policy) {
        throw new Error('Policy not found or invalid response');
      }
      
      const policy = response.policyInfo.Policy;
      
      return {
        name: policyName,
        version: policy.Version || '2012-10-17',
        statement: policy.Statement || [],
      };
    } catch (error) {
      logger.error(`Failed to get MinIO policy ${policyName} via mc:`, error);
      throw new Error('Policy not found');
    }
  }

  async updatePolicy(name: string, version: string, statement: any[]): Promise<Policy> {
    try {
      // MinIO doesn't have direct update, so we delete and recreate
      try {
        await this.deletePolicy(name);
      } catch (deleteError) {
        // Policy might not exist, continue with creation
        logger.warn(`Policy ${name} might not exist during update:`, deleteError);
      }
      
      return await this.createPolicy(name, version, statement);
    } catch (error) {
      logger.error(`Failed to update MinIO policy ${name} via mc:`, error);
      throw new Error(`Failed to update policy: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deletePolicy(policyName: string): Promise<void> {
    try {
      await this.executeMcCommand(`mc admin policy remove ${this.aliasName} ${policyName}`);
      logger.info(`MinIO policy deleted via mc: ${policyName}`);
    } catch (error) {
      logger.error(`Failed to delete MinIO policy ${policyName} via mc:`, error);
      throw new Error(`Failed to delete policy: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async validatePolicy(name: string, version: string, statement: any[]): Promise<{ valid: boolean; errors: string[] }> {
    try {
      const validationErrors: string[] = [];

      // Basic validation
      if (!name || name.length === 0) {
        validationErrors.push('Policy name is required');
      }

      if (!statement || statement.length === 0) {
        validationErrors.push('Policy must have at least one statement');
      }

      // Check for duplicate actions in statements
      statement.forEach((stmt: any, index: number) => {
        if (!stmt.Effect || !['Allow', 'Deny'].includes(stmt.Effect)) {
          validationErrors.push(`Statement ${index + 1}: Effect must be 'Allow' or 'Deny'`);
        }

        if (!stmt.Action || !Array.isArray(stmt.Action)) {
          validationErrors.push(`Statement ${index + 1}: Action must be an array`);
        }

        if (!stmt.Resource || !Array.isArray(stmt.Resource)) {
          validationErrors.push(`Statement ${index + 1}: Resource must be an array`);
        }

        if (stmt.Action && Array.isArray(stmt.Action)) {
          const uniqueActions = new Set(stmt.Action);
          if (uniqueActions.size !== stmt.Action.length) {
            validationErrors.push(`Statement ${index + 1}: Duplicate actions found`);
          }
        }

        // Check for valid resource ARNs
        if (stmt.Resource && Array.isArray(stmt.Resource)) {
          stmt.Resource.forEach((resource: string, resIndex: number) => {
            if (!resource.startsWith('arn:aws:s3:::')) {
              validationErrors.push(`Statement ${index + 1}, Resource ${resIndex + 1}: Invalid S3 ARN format`);
            }
          });
        }
      });

      return {
        valid: validationErrors.length === 0,
        errors: validationErrors,
      };
    } catch (error) {
      logger.error(`Failed to validate policy ${name}:`, error);
      return {
        valid: false,
        errors: ['Failed to validate policy structure'],
      };
    }
  }

  // Group Management Functions
  async listGroups(): Promise<string[]> {
    try {
      const output = await this.executeMcCommand(`mc admin group ls ${this.aliasName} --json`);

      if (!output.trim()) {
        return []; // No groups
      }
      
      // Parse JSON output
      try {
        const result = JSON.parse(output.trim());
        
        // Check if the response has the expected structure
        if (result.status === 'success') {
          return Array.isArray(result.groups) ? result.groups : [];
        } else {
          logger.warn('Unexpected group list response format:', result);
          return [];
        }
      } catch (parseError) {
        logger.warn('Failed to parse group list output:', output, parseError);
        return [];
      }
    } catch (error) {
      logger.error('Failed to list groups via mc admin:', error);
      throw new Error('Failed to retrieve groups from MinIO');
    }
  }

  async createGroup(name: string, description?: string, members: string[] = [], policies: string[] = []): Promise<Group> {
    try {
      // Create the group with initial members
      if (members.length > 0) {
        await this.executeMcCommand(`mc admin group add ${this.aliasName} ${name} ${members.join(' ')}`);
      } else {
        // Create empty group by adding and removing a dummy member
        const dummyUser = 'dummy-user-for-group-creation';
        try {
          await this.executeMcCommand(`mc admin group add ${this.aliasName} ${name} ${dummyUser}`);
          await this.executeMcCommand(`mc admin group remove ${this.aliasName} ${name} ${dummyUser}`);
        } catch (dummyError) {
          logger.warn('Failed to create empty group with dummy user method:', dummyError);
        }
      }

      // Attach policies if provided
      for (const policy of policies) {
        try {
          await this.executeMcCommand(`mc admin policy attach ${this.aliasName} ${policy} --group=${name}`);
        } catch (error) {
          logger.warn(`Failed to attach policy ${policy} to group ${name}:`, error);
        }
      }

      const newGroup: Group = {
        name,
        description,
        members,
        policies,
        status: 'enabled',
      };

      logger.info(`MinIO group created via mc: ${name}`);
      return newGroup;
    } catch (error) {
      logger.error(`Failed to create MinIO group ${name} via mc:`, error);
      throw new Error(`Failed to create group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getGroup(groupName: string): Promise<Group> {
    try {
      const output = await this.executeMcCommand(`mc admin group info ${this.aliasName} ${groupName} --json`);
      const groupInfo = JSON.parse(output);
      
      // Parse policies from comma-separated string
      const policies = groupInfo.groupPolicy ? 
        groupInfo.groupPolicy.split(',').map((p: string) => p.trim()).filter(Boolean) : 
        [];
      
      return {
        name: groupName,
        description: `MinIO Group: ${groupName}`,
        members: groupInfo.members || [],
        policies,
        status: groupInfo.groupStatus || 'enabled',
      };
    } catch (error) {
      logger.error(`Failed to get MinIO group ${groupName} via mc:`, error);
      throw new Error('Group not found');
    }
  }

  async updateGroup(name: string, description?: string, policies?: string[]): Promise<Group> {
    try {
      const existingGroup = await this.getGroup(name);

      // Update policies if provided
      if (policies !== undefined) {
        const currentPolicies = existingGroup.policies || [];
        
        // Detach removed policies
        for (const policy of currentPolicies) {
          if (!policies.includes(policy)) {
            await this.executeMcCommand(`mc admin policy detach ${this.aliasName} ${policy} --group=${name}`);
          }
        }
        
        // Attach new policies
        for (const policy of policies) {
          if (!currentPolicies.includes(policy)) {
            await this.executeMcCommand(`mc admin policy attach ${this.aliasName} ${policy} --group=${name}`);
          }
        }
        
        existingGroup.policies = policies;
      }

      if (description !== undefined) {
        existingGroup.description = description;
      }

      logger.info(`MinIO group updated via mc: ${name}`);
      return existingGroup;
    } catch (error) {
      logger.error(`Failed to update MinIO group ${name} via mc:`, error);
      throw new Error(`Failed to update group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deleteGroup(groupName: string): Promise<void> {
    try {
      // Get group info first to get members
      const group = await this.getGroup(groupName);
      
      // Remove all members from the group
      if (group.members && group.members.length > 0) {
        await this.executeMcCommand(`mc admin group remove ${this.aliasName} ${groupName} ${group.members.join(' ')}`);
      }

      // Now delete the group
      await this.executeMcCommand(`mc admin group rm ${this.aliasName} ${groupName}`);

      logger.info(`MinIO group deleted via mc: ${groupName}`);
    } catch (error) {
      logger.error(`Failed to delete MinIO group ${groupName} via mc:`, error);
      throw new Error(`Failed to delete group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async addMembersToGroup(groupName: string, members: string[]): Promise<Group> {
    try {
      // Get current group info
      const group = await this.getGroup(groupName);
      const currentMembers = group.members || [];
      
      // Add new members, avoiding duplicates
      const newMembers = [...new Set([...currentMembers, ...members])];
      
      // Update the group with all members
      await this.executeMcCommand(`mc admin group add ${this.aliasName} ${groupName} ${newMembers.join(' ')}`);
      
      group.members = newMembers;
      
      logger.info(`Members added to MinIO group ${groupName} via mc:`, members);
      return group;
    } catch (error) {
      logger.error(`Failed to add members to MinIO group ${groupName} via mc:`, error);
      throw new Error(`Failed to add members to group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async removeMembersFromGroup(groupName: string, members: string[]): Promise<Group> {
    try {
      // Remove specified members
      await this.executeMcCommand(`mc admin group remove ${this.aliasName} ${groupName} ${members.join(' ')}`);
      
      // Get updated group info
      const group = await this.getGroup(groupName);
      
      logger.info(`Members removed from MinIO group ${groupName} via mc:`, members);
      return group;
    } catch (error) {
      logger.error(`Failed to remove members from MinIO group ${groupName} via mc:`, error);
      throw new Error(`Failed to remove members from group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async attachPoliciesToGroup(groupName: string, policies: string[]): Promise<Group> {
    try {
      // Attach new policies
      for (const policy of policies) {
        await this.executeMcCommand(`mc admin policy attach ${this.aliasName} ${policy} --group=${groupName}`);
      }
      
      // Get updated group info
      const group = await this.getGroup(groupName);
      
      logger.info(`Policies attached to MinIO group ${groupName} via mc:`, policies);
      return group;
    } catch (error) {
      logger.error(`Failed to attach policies to MinIO group ${groupName} via mc:`, error);
      throw new Error(`Failed to attach policies to group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async detachPoliciesFromGroup(groupName: string, policies: string[]): Promise<Group> {
    try {
      // Detach specified policies
      for (const policy of policies) {
        await this.executeMcCommand(`mc admin policy detach ${this.aliasName} ${policy} --group=${groupName}`);
      }
      
      // Get updated group info
      const group = await this.getGroup(groupName);
      
      logger.info(`Policies detached from MinIO group ${groupName} via mc:`, policies);
      return group;
    } catch (error) {
      logger.error(`Failed to detach policies from MinIO group ${groupName} via mc:`, error);
      throw new Error(`Failed to detach policies from group: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Bucket Management Functions
  async listBuckets(detailed: boolean = false): Promise<BucketInfo[]> {
    try {
      const output = await this.executeMcCommand(`mc ls ${this.aliasName} --json`);
      const buckets: BucketInfo[] = [];
      
      if (!output.trim()) {
        return buckets; // No buckets
      }
      
      // Parse line-by-line JSON output
      const lines = output.trim().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const bucketInfo = JSON.parse(line);
          if (bucketInfo.type === 'folder' && bucketInfo.key) {
            const bucketName = bucketInfo.key.replace(/\/$/, ''); // Remove trailing slash
            const bucket: BucketInfo = {
              name: bucketName,
              lastModified: new Date(bucketInfo.lastModified),
            };

            // If detailed info is requested, fetch object count and size
            if (detailed) {
              try {
                const detailedInfo = await this.getBucketDetails(bucketName);
                bucket.objectCount = detailedInfo.objectCount;
                bucket.size = detailedInfo.size;
              } catch (detailError) {
                logger.warn(`Failed to get detailed info for bucket ${bucketName}:`, detailError);
                // Set defaults if we can't get detailed info
                bucket.objectCount = 0;
                bucket.size = 0;
              }
            }

            buckets.push(bucket);
          }
        } catch (parseError) {
          logger.warn('Failed to parse bucket line:', line, parseError);
        }
      }

      return buckets;
    } catch (error) {
      logger.error('Failed to list buckets via mc:', error);
      throw new Error('Failed to retrieve buckets from MinIO');
    }
  }

  private async getBucketDetails(bucketName: string): Promise<{ objectCount: number; size: number }> {
    try {
      // Use mc stat to get bucket usage statistics - much faster and more reliable
      const quotedPath = `"${this.aliasName}/${bucketName}"`;
      const output = await this.executeMcCommand(`mc stat ${quotedPath} --json`);
      
      if (!output.trim()) {
        return { objectCount: 0, size: 0 };
      }

      const statInfo = JSON.parse(output);
      
      // Extract usage information from the stat response
      const usage = statInfo.Usage || {};
      const objectCount = usage.objectsCount || 0;
      const size = usage.size || 0;

      return { objectCount, size };
    } catch (error) {
      logger.warn(`Failed to get bucket details for ${bucketName}:`, error);
      return { objectCount: 0, size: 0 };
    }
  }

  async createBucket(bucketName: string, region?: string): Promise<void> {
    try {
      const quotedPath = `"${this.aliasName}/${bucketName}"`;
      await this.executeMcCommand(`mc mb ${quotedPath}`);
      logger.info(`Bucket created via mc: ${bucketName}`);
    } catch (error) {
      logger.error(`Failed to create bucket ${bucketName} via mc:`, error);
      throw new Error(`Failed to create bucket: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deleteBucket(bucketName: string): Promise<void> {
    try {
      const quotedPath = `"${this.aliasName}/${bucketName}"`;
      await this.executeMcCommand(`mc rb ${quotedPath}`);
      logger.info(`Bucket deleted via mc: ${bucketName}`);
    } catch (error) {
      logger.error(`Failed to delete bucket ${bucketName} via mc:`, error);
      throw new Error(`Failed to delete bucket: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async bucketExists(bucketName: string): Promise<boolean> {
    try {
      const quotedPath = `"${this.aliasName}/${bucketName}"`;
      await this.executeMcCommand(`mc stat ${quotedPath}`);
      return true;
    } catch (error) {
      // mc stat returns non-zero exit code if bucket doesn't exist
      return false;
    }
  }

  // Object Management Functions
  async listObjects(bucketName: string, prefix?: string, recursive: boolean = false): Promise<ObjectInfo[]> {
    try {
      const recursiveFlag = recursive ? '--recursive' : '';
      const prefixPath = prefix ? `${bucketName}/${prefix}` : bucketName;
      // Properly quote the path to handle spaces and special characters
      const quotedPath = `"${this.aliasName}/${prefixPath}"`;
      const output = await this.executeMcCommand(`mc ls ${recursiveFlag} ${quotedPath} --json`);
      
      const objects: ObjectInfo[] = [];
      
      if (!output.trim()) {
        return objects; // No objects
      }
      
      // Parse line-by-line JSON output
      const lines = output.trim().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const objectInfo = JSON.parse(line);
          if (objectInfo.key) {
            const isDirectory = objectInfo.type === 'folder' || objectInfo.key.endsWith('/');
            
            objects.push({
              name: objectInfo.key,
              size: objectInfo.size || 0,
              lastModified: new Date(objectInfo.lastModified),
              etag: objectInfo.etag || '',
              isDir: isDirectory,
            });
          }
        } catch (parseError) {
          logger.warn('Failed to parse object line:', line, parseError);
        }
      }

      return objects;
    } catch (error) {
      logger.error(`Failed to list objects in bucket ${bucketName} via mc:`, error);
      throw new Error(`Failed to list objects: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async listObjectsV2(
    bucketName: string, 
    prefix?: string, 
    recursive: boolean = false,
    maxKeys: number = 100,
    continuationToken?: string
  ): Promise<{ objects: ObjectInfo[]; isTruncated: boolean; nextContinuationToken?: string; prefixes: string[] }> {
    try {
      const objects: ObjectInfo[] = [];
      const prefixes: string[] = [];
      let isTruncated = false;
      let nextContinuationToken: string | undefined;

      // Use MinIO client's listObjectsV2 method for proper pagination
      logger.info(`Listing objects V2 in bucket ${bucketName}`, {recursive, maxKeys, prefix});

      const stream = this.minioClient.listObjectsV2(bucketName, prefix, recursive, continuationToken);

      return new Promise((resolve, reject) => {
        let isResolved = false;

        const finishStream = () => {
          if (!isResolved) {
            isResolved = true;
            logger.info(`Listed ${objects.length} objects from bucket ${bucketName} with pagination`);
            resolve({
              objects,
              isTruncated,
              nextContinuationToken,
              prefixes
            });
          }
        };

        stream.on('data', (obj) => {
          if (isResolved) return; // Don't process more if already resolved

          // Handle both objects (with 'name') and folders/prefixes (with 'prefix')
          const itemName = obj.name || obj.prefix;
          
          if (!itemName) {
            logger.warn('Received object without name or prefix, skipping:', obj);
            return;
          }

          // Determine if this is a directory/folder
          const isDirectory = Boolean(obj.prefix) || itemName.endsWith('/');

          if (isDirectory) {
            prefixes.push(itemName);
          }

          objects.push({
            name: itemName,
            size: obj.size || 0,
            lastModified: obj.lastModified || new Date(),
            etag: obj.etag || '',
            isDir: isDirectory,
          });

          // Implement manual pagination check
          if (objects.length >= maxKeys) {
            isTruncated = true;
            // Generate simple continuation token based on last object
            nextContinuationToken = itemName;
            stream.destroy();
            finishStream();
          }
        });

        stream.on('error', (error) => {
          if (!isResolved) {
            isResolved = true;
            logger.error(`Failed to list objects V2 in bucket ${bucketName}:`, error);
            reject(error);
          }
        });

        stream.on('end', () => {
          finishStream();
        });

        stream.on('close', () => {
          finishStream();
        });
      });
    } catch (error) {
      logger.error(`Failed to list objects V2 in bucket ${bucketName} via MinIO client:`, error);
      throw new Error(`Failed to list objects: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getObject(bucketName: string, objectName: string): Promise<Readable> {
    try {
      // Use MinIO SDK's getObject method instead of mc command for better reliability
      const objectStream = await this.minioClient.getObject(bucketName, objectName);
      
      logger.info(`Object stream retrieved via MinIO SDK: ${objectName} from bucket ${bucketName}`);
      return objectStream;
    } catch (error) {
      logger.error(`Failed to get object ${objectName} from bucket ${bucketName} via MinIO SDK:`, error);
      throw new Error(`Failed to get object: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async putObject(bucketName: string, objectName: string, stream: Readable, size?: number, metaData?: any): Promise<void> {
    try {
      // Use MinIO SDK's putObject method instead of mc command for better reliability
      await this.minioClient.putObject(bucketName, objectName, stream, size, metaData);
      
      logger.info(`Object uploaded via MinIO SDK: ${objectName} to bucket ${bucketName}`);
    } catch (error) {
      logger.error(`Failed to upload object ${objectName} to bucket ${bucketName} via MinIO SDK:`, error);
      throw new Error(`Failed to upload object: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async removeObject(bucketName: string, objectName: string): Promise<void> {
    try {
      // Use MinIO SDK's removeObject method instead of mc command for better reliability
      await this.minioClient.removeObject(bucketName, objectName);
      logger.info(`Object deleted via MinIO SDK: ${objectName} from bucket ${bucketName}`);
    } catch (error) {
      logger.error(`Failed to delete object ${objectName} from bucket ${bucketName} via MinIO SDK:`, error);
      throw new Error(`Failed to delete object: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async removeFolder(bucketName: string, folderPrefix: string): Promise<void> {
    try {
      // List all objects in the folder recursively
      const objects = await this.listObjects(bucketName, folderPrefix, true);
      
      if (objects.length === 0) {
        // If no objects found, the folder might be empty or not exist
        logger.info(`No objects found in folder: ${folderPrefix} in bucket ${bucketName}`);
        return;
      }

      // Remove all objects in the folder
      const deletePromises = objects.map(object => 
        this.minioClient.removeObject(bucketName, folderPrefix + object.name)
      );
      
      await Promise.all(deletePromises);
      logger.info(`Folder deleted via MinIO SDK: ${folderPrefix} from bucket ${bucketName}, removed ${objects.length} objects`);
    } catch (error) {
      logger.error(`Failed to delete folder ${folderPrefix} from bucket ${bucketName} via MinIO SDK:`, error);
      throw new Error(`Failed to delete folder: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async statObject(bucketName: string, objectName: string): Promise<any> {
    try {
      // Use MinIO SDK's statObject method instead of mc command for better reliability
      const stat = await this.minioClient.statObject(bucketName, objectName);
      
      return {
        size: stat.size,
        lastModified: stat.lastModified,
        etag: stat.etag,
        contentType: stat.metaData?.['content-type'] || 'application/octet-stream',
        metaData: stat.metaData || {},
      };
    } catch (error) {
      logger.error(`Failed to get object stats ${objectName} from bucket ${bucketName} via MinIO SDK:`, error);
      throw new Error(`Failed to get object stats: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async copyObject(bucketName: string, objectName: string, sourceObject: string): Promise<void> {
    try {
      // Properly quote paths to handle spaces and special characters
      const destinationPath = `"${this.aliasName}/${bucketName}/${objectName}"`;
      await this.executeMcCommand(`mc cp "${sourceObject}" ${destinationPath}`);
      logger.info(`Object copied via mc: ${sourceObject} to ${objectName} in bucket ${bucketName}`);
    } catch (error) {
      logger.error(`Failed to copy object from ${sourceObject} to ${objectName} via mc:`, error);
      throw new Error(`Failed to copy object: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async presignedGetObject(bucketName: string, objectName: string, expiry: number = 7 * 24 * 60 * 60): Promise<string> {
    try {
      const expiryStr = `${Math.floor(expiry / 60)}m`; // Convert seconds to minutes
      // Properly quote the object path to handle spaces and special characters
      const objectPath = `"${this.aliasName}/${bucketName}/${objectName}"`;
      const output = await this.executeMcCommand(`mc share download --expire ${expiryStr} --json ${objectPath}`);
      
      // Parse JSON output to get the presigned URL
      const shareInfo = JSON.parse(output.trim());
      
      if (!shareInfo.share) {
        throw new Error('Failed to extract presigned URL from mc JSON output');
      }
      
      return shareInfo.share;
    } catch (error) {
      logger.error(`Failed to generate presigned URL for ${objectName} via mc:`, error);
      throw new Error(`Failed to generate presigned URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async presignedPutObject(bucketName: string, objectName: string, expiry: number = 7 * 24 * 60 * 60): Promise<string> {
    try {
      const expiryStr = `${Math.floor(expiry / 60)}m`; // Convert seconds to minutes
      // Properly quote the object path to handle spaces and special characters
      const objectPath = `"${this.aliasName}/${bucketName}/${objectName}"`;
      const output = await this.executeMcCommand(`mc share upload --expire ${expiryStr} --json ${objectPath}`);
      
      // Parse JSON output to get the presigned URL
      const shareInfo = JSON.parse(output.trim());
      
      if (!shareInfo.share) {
        throw new Error('Failed to extract presigned URL from mc JSON output');
      }
      
      return shareInfo.share;
    } catch (error) {
      logger.error(`Failed to generate presigned PUT URL for ${objectName} via mc:`, error);
      throw new Error(`Failed to generate presigned URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Factory function to create admin service with user credentials
export const createMinIOAdminService = (accessKey: string, secretKey: string): MinIOAdminService => {
  const config: MinIOAdminConfig = {
    endpoint: process.env.MINIO_ENDPOINT || 'localhost',
    port: parseInt(process.env.MINIO_PORT || '9000'),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    accessKey,
    secretKey,
  };

  return new MinIOAdminService(config);
};