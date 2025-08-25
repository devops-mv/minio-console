export interface User {
  accessKey: string
}

export interface LoginRequest {
  accessKey: string
  secretKey: string
}

export interface LoginResponse {
  token: string
  expiresIn: string
  user: User
}

export interface BucketInfo {
  name: string
  lastModified: string
  versioning?: boolean
  quota?: number
  policies?: string[]
  objectCount?: number
  size?: number
}

export interface ObjectInfo {
  name: string
  size: number
  lastModified: string
  etag: string
  contentType?: string
  metadata?: Record<string, string>
  isDir?: boolean
}

export interface AccessKey {
  accessKey: string
  secretKey?: string
  status: 'enabled' | 'disabled'
  name?: string
  description?: string
  comments?: string
  expiry?: string
  policy?: string
}

export interface Policy {
  name: string
  version: string
  statement: PolicyStatement[]
}

export interface PolicyStatement {
  effect: 'Allow' | 'Deny'
  action: string[]
  resource: string[]
  condition?: Record<string, any>
}

export interface UserInfo {
  accessKey: string
  status: 'enabled' | 'disabled'
  policies?: string[]
  groups?: string[]
}

export interface Group {
  name: string
  description?: string
  members: string[]
  policies?: string[]
  status?: 'enabled' | 'disabled'
}

export interface GroupListResponse {
  groups: string[]
  count: number
}

export interface ApiError {
  error: string
  timestamp: string
  path: string
}

export interface UploadProgress {
  loaded: number
  total: number
  percentage: number
}

export interface PaginatedObjectResponse {
  bucketName: string
  prefix: string
  objects: ObjectInfo[]
  count: number
  isTruncated: boolean
  nextContinuationToken?: string
  prefixes: string[]
  maxKeys: number
}
