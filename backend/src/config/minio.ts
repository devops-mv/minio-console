import * as Minio from 'minio';
import { logger } from '../utils/logger';

export interface MinIOConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  pathStyle: boolean;
}

export const getMinIOConfig = (): MinIOConfig => ({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
  pathStyle: process.env.MINIO_PATH_STYLE === 'true',
});

export const createMinIOClient = (config?: Partial<MinIOConfig>): Minio.Client => {
  const defaultConfig = getMinIOConfig();
  const finalConfig = { ...defaultConfig, ...config };

  try {
    const client = new Minio.Client(finalConfig);
    return client;
  } catch (error) {
    logger.error('Failed to create MinIO client:', error);
    throw new Error('MinIO client initialization failed');
  }
};

export const defaultMinIOClient = createMinIOClient();
