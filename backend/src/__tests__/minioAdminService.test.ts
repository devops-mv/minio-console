import { MinIOAdminService } from '../services/minioAdminService';

// Mock all external dependencies
jest.mock('child_process');
jest.mock('util');
jest.mock('fs');
jest.mock('path');
jest.mock('os');
jest.mock('../config/minio');
jest.mock('minio');
jest.mock('../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn()
  }
}));

describe('MinIOAdminService', () => {
  let service: MinIOAdminService;
  let mockConfig: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfig = {
      endpoint: 'localhost',
      port: 9000,
      useSSL: false,
      accessKey: 'minioadmin',
      secretKey: 'minioadmin'
    };
    
    // Mock the createMinIOClient function
    require('../config/minio').createMinIOClient = jest.fn().mockReturnValue({
      listBuckets: jest.fn(),
      getObject: jest.fn(),
      putObject: jest.fn(),
      removeObject: jest.fn(),
      statObject: jest.fn(),
      presignedGetObject: jest.fn(),
      presignedPutObject: jest.fn()
    });
    
    // Mock the logger
    require('../utils/logger').logger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    };
    
    service = new MinIOAdminService(mockConfig);
  });

  describe('constructor', () => {
    it('should initialize with correct config', () => {
      expect(service).toBeInstanceOf(MinIOAdminService);
    });
  });

  describe('validatePolicy', () => {
    it('should validate valid policy', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid policy', async () => {
      const statement = [
        {
          Effect: 'Invalid',
          Action: 'not-an-array',
          Resource: 'not-an-array'
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should validate policy with multiple statements', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        },
        {
          Effect: 'Deny',
          Action: ['s3:DeleteObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject policy with invalid Effect', async () => {
      const statement = [
        {
          Effect: 'Maybe',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject policy with invalid Action format', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: 's3:GetObject', // Should be array
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject policy with invalid Resource format', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: 'arn:aws:s3:::bucket/*' // Should be array
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject policy with empty statements', async () => {
      const statement: any[] = [];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Policy must have at least one statement');
    });

    it('should validate policy with complex nested structure', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject', 's3:PutObject'],
          Resource: ['arn:aws:s3:::bucket/*'],
          Condition: {
            StringEquals: {
              's3:prefix': 'public/'
            }
          }
        }
      ];
      const result = await service.validatePolicy('testpolicy', '2012-10-17', statement);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('error handling', () => {
    it('should handle empty policy name', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy('', '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Policy name is required');
    });

    it('should handle null policy name', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy(null as any, '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Policy name is required');
    });

    it('should handle undefined policy name', async () => {
      const statement = [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::bucket/*']
        }
      ];
      const result = await service.validatePolicy(undefined as any, '2012-10-17', statement);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Policy name is required');
    });
  });
});

