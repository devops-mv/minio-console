export interface BucketInfo {
  name: string;
  lastModified: Date;
  versioning?: boolean;
  quota?: number;
  policies?: string[];
  objectCount?: number;
  size?: number;
}

export interface ObjectInfo {
  name: string;
  size: number;
  lastModified: Date;
  etag: string;
  contentType?: string;
  metadata?: Record<string, string>;
  isDir?: boolean;
}

export interface AccessKey {
  accessKey: string;
  secretKey?: string;
  status?: 'enabled' | 'disabled';
  name?: string;
  description?: string;
  comments?: string;
  expiry?: Date;
  policy?: string;
}

export interface Policy {
  name: string;
  version: string;
  statement: PolicyStatement[];
}

export interface PolicyStatement {
  Effect?: 'Allow' | 'Deny';
  effect?: 'Allow' | 'Deny';
  Action?: string[];
  action?: string[];
  Resource?: string[];
  resource?: string[];
  Condition?: Record<string, any>;
  condition?: Record<string, any>;
}

export interface User {
  accessKey: string;
  status: 'enabled' | 'disabled';
  policies?: string[];
  groups?: string[];
}

export interface Group {
  name: string;
  description?: string;
  members: string[];
  policies?: string[];
  status?: 'enabled' | 'disabled';
}

export interface AuditLog {
  timestamp: Date;
  action: string;
  resource: string;
  user: string;
  details?: any;
  success: boolean;
}

export interface LoginRequest {
  accessKey: string;
  secretKey: string;
}

export interface LoginResponse {
  token: string;
  expiresIn: string;
  user: {
    accessKey: string;
  };
}
