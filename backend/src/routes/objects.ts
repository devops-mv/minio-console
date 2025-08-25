import express from 'express';
import Joi from 'joi';
import multer from 'multer';
import { createMinIOAdminService } from '../services/minioAdminService';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateParams, validateQuery } from '../middleware/validation';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { logAuditEvent } from '../utils/logger';
import { Readable } from 'stream';

export const objectsRouter = express.Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
});

const bucketParamsSchema = Joi.object({
  bucketName: Joi.string().required(),
});

const objectParamsSchema = Joi.object({
  bucketName: Joi.string().required(),
  objectName: Joi.string().required(),
});

const folderParamsSchema = Joi.object({
  bucketName: Joi.string().required(),
  folderPrefix: Joi.string().required(),
});

const listObjectsQuerySchema = Joi.object({
  prefix: Joi.string().optional().allow(''),
  recursive: Joi.boolean().optional(),
  maxKeys: Joi.number().integer().min(1).max(1000).optional(),
});

const listObjectsV2QuerySchema = Joi.object({
  prefix: Joi.string().optional().allow(''),
  recursive: Joi.boolean().optional(),
  maxKeys: Joi.number().integer().min(1).max(1000).optional().default(100),
  continuationToken: Joi.string().optional(),
});

// Apply authentication middleware to all routes
objectsRouter.use(authenticateToken);

// List objects in a bucket
objectsRouter.get('/:bucketName', 
  validateParams(bucketParamsSchema),
  validateQuery(listObjectsQuerySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName } = req.params;
    const { prefix, recursive } = req.query;
    const recursiveBool = recursive === 'true';
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      // Check if bucket exists
      const exists = await minioAdminService.bucketExists(bucketName);
      if (!exists) {
        throw createError('Bucket not found', 404);
      }

      const objects = await minioAdminService.listObjects(bucketName, prefix as string, recursiveBool);
      
      logAuditEvent('LIST_OBJECTS', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        prefix, 
        objectCount: objects.length 
      });
      
      res.json({
        bucketName,
        prefix: prefix || '',
        objects,
        count: objects.length,
      });
    } catch (error: any) {
      logAuditEvent('LIST_OBJECTS_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        error: error.message 
      });
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to list objects', 500);
    }
  })
);

// List objects in a bucket with pagination (V2)
objectsRouter.get('/:bucketName/v2',
  validateParams(bucketParamsSchema),
  validateQuery(listObjectsV2QuerySchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName } = req.params;
    const { prefix, recursive, maxKeys = 100, continuationToken } = req.query;
    const recursiveBool = recursive === 'true';
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      // Check if bucket exists
      const exists = await minioAdminService.bucketExists(bucketName);
      if (!exists) {
        throw createError('Bucket not found', 404);
      }

      const result = await minioAdminService.listObjectsV2(
        bucketName, 
        prefix as string, 
        recursiveBool,
        maxKeys as number,
        continuationToken as string
      );
      
      logAuditEvent('LIST_OBJECTS_V2', 'OBJECT', req.user!.accessKey, {
        bucketName, 
        prefix, 
        objectCount: result.objects.length,
        maxKeys,
        isTruncated: result.isTruncated
      });
      
      res.json({
        bucketName,
        prefix: prefix || '',
        objects: result.objects,
        count: result.objects.length,
        isTruncated: result.isTruncated,
        nextContinuationToken: result.nextContinuationToken,
        prefixes: result.prefixes,
        maxKeys: maxKeys as number
      });
    } catch (error: any) {
      logAuditEvent('LIST_OBJECTS_V2_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        error: error.message 
      });
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to list objects', 500);
    }
  })
);

// Get object metadata
objectsRouter.get('/:bucketName/:objectName/stat',
  validateParams(objectParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName, objectName } = req.params;
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      const stat = await minioAdminService.statObject(bucketName, decodeURIComponent(objectName));
      
      logAuditEvent('GET_OBJECT_STAT', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName 
      });
      
      res.json(stat);
    } catch (error: any) {
      logAuditEvent('GET_OBJECT_STAT_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        error: error.message 
      });
      
      if (error.code === 'NotFound') {
        throw createError('Object not found', 404);
      }
      throw createError('Failed to get object metadata', 500);
    }
  })
);

// Download an object
objectsRouter.get('/:bucketName/:objectName/download',
  validateParams(objectParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName, objectName } = req.params;
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      const objectStream = await minioAdminService.getObject(bucketName, decodeURIComponent(objectName));
      const stat = await minioAdminService.statObject(bucketName, decodeURIComponent(objectName));
      
      res.setHeader('Content-Type', stat.metaData['content-type'] || 'application/octet-stream');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Content-Disposition', `attachment; filename="${objectName}"`);
      
      objectStream.pipe(res);
      
      logAuditEvent('DOWNLOAD_OBJECT', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        size: stat.size 
      });
    } catch (error: any) {
      logAuditEvent('DOWNLOAD_OBJECT_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        error: error.message 
      });
      
      if (error.code === 'NotFound') {
        throw createError('Object not found', 404);
      }
      throw createError('Failed to download object', 500);
    }
  })
);

// Upload an object
objectsRouter.post('/:bucketName/upload',
  validateParams(bucketParamsSchema),
  upload.single('file'),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName } = req.params;
    const { objectName, metadata } = req.body;
    const file = req.file;

    // Clean up object name to avoid double slashes and other invalid patterns
    const cleanObjectName = objectName?.replace(/\/+/g, '/').replace(/^\//, '') || '';

    if (!file) {
      throw createError('No file provided', 400);
    }

    if (!cleanObjectName) {
      throw createError('Object name is required', 400);
    }

    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      // Check if bucket exists
      const exists = await minioAdminService.bucketExists(bucketName);
      if (!exists) {
        throw createError('Bucket not found', 404);
      }

      const stream = Readable.from(file.buffer);
      const metaData = {
        'Content-Type': file.mimetype,
        ...JSON.parse(metadata || '{}'),
      };

      await minioAdminService.putObject(bucketName, cleanObjectName, stream, file.size, metaData);
      
      logAuditEvent('UPLOAD_OBJECT', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName: cleanObjectName,
        size: file.size,
        contentType: file.mimetype 
      });
      
      res.status(201).json({
        message: 'Object uploaded successfully',
        bucketName,
        objectName: cleanObjectName,
        size: file.size,
        contentType: file.mimetype,
      });
    } catch (error: any) {
      logAuditEvent('UPLOAD_OBJECT_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName: cleanObjectName,
        error: error.message 
      });
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to upload object', 500);
    }
  })
);

// Delete an object
objectsRouter.delete('/:bucketName/:objectName',
  validateParams(objectParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName, objectName } = req.params;
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      await minioAdminService.removeObject(bucketName, decodeURIComponent(objectName));
      
      logAuditEvent('DELETE_OBJECT', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName 
      });
      
      res.json({ 
        message: 'Object deleted successfully',
        bucketName,
        objectName,
      });
    } catch (error: any) {
      logAuditEvent('DELETE_OBJECT_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        error: error.message 
      });
      
      if (error.code === 'NotFound') {
        throw createError('Object not found', 404);
      }
      throw createError('Failed to delete object', 500);
    }
  })
);

// Delete a folder (recursively)
objectsRouter.delete('/:bucketName/:folderPrefix/folder',
  validateParams(folderParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName, folderPrefix } = req.params;
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      await minioAdminService.removeFolder(bucketName, decodeURIComponent(folderPrefix));
      
      logAuditEvent('DELETE_FOLDER', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        folderPrefix 
      });
      
      res.json({ 
        message: 'Folder deleted successfully',
        bucketName,
        folderPrefix,
      });
    } catch (error: any) {
      logAuditEvent('DELETE_FOLDER_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        folderPrefix,
        error: error.message 
      });
      
      if (error.code === 'NotFound') {
        throw createError('Folder not found', 404);
      }
      throw createError('Failed to delete folder', 500);
    }
  })
);

// Get presigned URL for object download
objectsRouter.post('/:bucketName/:objectName/presigned-url',
  validateParams(objectParamsSchema),
  asyncHandler(async (req: AuthRequest, res: express.Response) => {
    const { bucketName, objectName } = req.params;
    const { expiry = 3600, method = 'GET' } = req.body; // Default 1 hour expiry
    const minioAdminService = createMinIOAdminService(req.user!.accessKey, req.user!.secretKey);

    try {
      let presignedUrl: string;
      
      if (method === 'GET') {
        presignedUrl = await minioAdminService.presignedGetObject(bucketName, decodeURIComponent(objectName), expiry);
      } else if (method === 'PUT') {
        presignedUrl = await minioAdminService.presignedPutObject(bucketName, decodeURIComponent(objectName), expiry);
      } else {
        throw createError('Invalid method. Use GET or PUT', 400);
      }
      
      logAuditEvent('GENERATE_PRESIGNED_URL', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        method,
        expiry 
      });
      
      res.json({
        presignedUrl,
        expiry,
        method,
        bucketName,
        objectName,
      });
    } catch (error: any) {
      logAuditEvent('GENERATE_PRESIGNED_URL_FAILED', 'OBJECT', req.user!.accessKey, { 
        bucketName, 
        objectName,
        error: error.message 
      });
      
      if (error.statusCode) {
        throw error;
      }
      throw createError('Failed to generate presigned URL', 500);
    }
  })
);
