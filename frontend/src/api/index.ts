import axios from 'axios'
import type { 
  LoginRequest, 
  LoginResponse, 
  BucketInfo, 
  ObjectInfo, 
  AccessKey, 
  Policy, 
  UserInfo, 
  Group,
  ApiError,
  PaginatedObjectResponse
} from '@/types'
import { useAuthStore } from '@/stores/auth'
import { useToast } from 'vue-toastification'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const authStore = useAuthStore()
  if (authStore.token) {
    config.headers.Authorization = `Bearer ${authStore.token}`
  }
  return config
})

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const toast = useToast()
    const authStore = useAuthStore()
    
    if (error.response?.status === 401) {
      authStore.logout()
      toast.error('Session expired. Please login again.')
    } else if (error.response?.data?.error) {
      const apiError: ApiError = error.response.data
      toast.error(apiError.error)
    } else {
      toast.error('An unexpected error occurred')
    }
    
    return Promise.reject(error)
  }
)

// Auth API
export const authApi = {
  login: (credentials: LoginRequest): Promise<LoginResponse> =>
    api.post('/auth/login', credentials).then(res => res.data),
  
  logout: (): Promise<void> =>
    api.post('/auth/logout').then(res => res.data),
  
  verify: (): Promise<{ valid: boolean; user: { accessKey: string } }> =>
    api.get('/auth/verify').then(res => res.data),
  
  getCurrentUserPolicy: (): Promise<{ policy: any }> =>
    api.get('/auth/current-user-policy').then(res => res.data)
}

// Buckets API
export const bucketsApi = {
  list: (detailed: boolean = false): Promise<BucketInfo[]> =>
    api.get('/buckets', { params: { detailed: detailed.toString() } }).then(res => res.data),
  
  create: (name: string, region?: string): Promise<{ message: string; bucket: { name: string; region?: string } }> =>
    api.post('/buckets', { name, region }).then(res => res.data),
  
  delete: (bucketName: string): Promise<{ message: string }> =>
    api.delete(`/buckets/${bucketName}`).then(res => res.data),
  
  exists: (bucketName: string): Promise<{ exists: boolean }> =>
    api.get(`/buckets/${bucketName}/exists`).then(res => res.data)
}

// Objects API
export const objectsApi = {
  list: (bucketName: string, prefix?: string, recursive?: boolean): Promise<{ bucketName: string; prefix: string; objects: ObjectInfo[]; count: number }> =>
    api.get(`/objects/${bucketName}`, { 
      params: { prefix, recursive } 
    }).then(res => res.data),
  
  listPaginated: (
    bucketName: string, 
    prefix?: string, 
    recursive?: boolean, 
    maxKeys?: number, 
    continuationToken?: string
  ): Promise<PaginatedObjectResponse> =>
    api.get(`/objects/${bucketName}/v2`, { 
      params: { prefix, recursive, maxKeys, continuationToken } 
    }).then(res => res.data),
  
  upload: (bucketName: string, objectName: string, file: File, metadata?: Record<string, string>, onProgress?: (progress: number) => void): Promise<{ message: string; bucketName: string; objectName: string; size: number; contentType: string }> => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('objectName', objectName)
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata))
    }
    
    return api.post(`/objects/${bucketName}/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentage = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(percentage)
        }
      }
    }).then(res => res.data)
  },
  
  download: (bucketName: string, objectName: string): Promise<Blob> =>
    api.get(`/objects/${bucketName}/${encodeURIComponent(objectName)}/download`, {
      responseType: 'blob'
    }).then(res => res.data),
  
  delete: (bucketName: string, objectName: string): Promise<{ message: string; bucketName: string; objectName: string }> =>
    api.delete(`/objects/${bucketName}/${encodeURIComponent(objectName)}`).then(res => res.data),
  
  deleteFolder: (bucketName: string, folderPrefix: string): Promise<{ message: string; bucketName: string; folderPrefix: string }> =>
    api.delete(`/objects/${bucketName}/${encodeURIComponent(folderPrefix)}/folder`).then(res => res.data),
  
  getStat: (bucketName: string, objectName: string): Promise<any> =>
    api.get(`/objects/${bucketName}/${encodeURIComponent(objectName)}/stat`).then(res => res.data),
  
  getPresignedUrl: (bucketName: string, objectName: string, method: 'GET' | 'PUT' = 'GET', expiry: number = 3600): Promise<{ presignedUrl: string; expiry: number; method: string; bucketName: string; objectName: string }> =>
    api.post(`/objects/${bucketName}/${encodeURIComponent(objectName)}/presigned-url`, {
      method,
      expiry
    }).then(res => res.data)
}

// Access Keys API
export const accessKeysApi = {
  list: (): Promise<{ accessKeys: AccessKey[]; count: number }> =>
    api.get('/access-keys').then(res => res.data),
  
  create: (name?: string, description?: string, comments?: string, expiry?: string, policy?: string): Promise<{ message: string; accessKey: AccessKey }> =>
    api.post('/access-keys', { name, description, comments, expiry, policy }).then(res => res.data),
  
  get: (accessKey: string): Promise<AccessKey> =>
    api.get(`/access-keys/${accessKey}`).then(res => res.data),
  
  update: (accessKey: string, updates: Partial<AccessKey>): Promise<{ message: string; accessKey: AccessKey }> =>
    api.put(`/access-keys/${accessKey}`, updates).then(res => res.data),
  
  delete: (accessKey: string): Promise<{ message: string; accessKey: string }> =>
    api.delete(`/access-keys/${accessKey}`).then(res => res.data),
  
  updateStatus: (accessKey: string, status: 'enabled' | 'disabled'): Promise<{ message: string; accessKey: AccessKey }> =>
    api.patch(`/access-keys/${accessKey}/status`, { status }).then(res => res.data)
}

// Policies API
export const policiesApi = {
  list: (): Promise<{ policies: Policy[]; count: number }> =>
    api.get('/policies').then(res => res.data),
  
  create: (policy: Policy): Promise<{ message: string; policy: Policy }> =>
    api.post('/policies', policy).then(res => res.data),
  
  get: (policyName: string): Promise<Policy> =>
    api.get(`/policies/${policyName}`).then(res => res.data),
  
  update: (policyName: string, updates: Partial<Policy>): Promise<{ message: string; policy: Policy }> =>
    api.put(`/policies/${policyName}`, updates).then(res => res.data),
  
  delete: (policyName: string): Promise<{ message: string; policyName: string }> =>
    api.delete(`/policies/${policyName}`).then(res => res.data),
  
  validate: (policy: Policy): Promise<{ valid: boolean; errors: string[]; policy: Policy }> =>
    api.post('/policies/validate', policy).then(res => res.data),
  
  getUsers: (policyName: string): Promise<{ users: UserInfo[]; count: number }> =>
    api.get(`/policies/${policyName}/users`).then(res => res.data),
  
  getGroups: (policyName: string): Promise<{ groups: string[]; count: number }> =>
    api.get(`/policies/${policyName}/groups`).then(res => res.data)
}

// Users API
export const usersApi = {
  list: (): Promise<{ users: UserInfo[]; count: number }> =>
    api.get('/users').then(res => res.data),
  
  create: (accessKey?: string, policies?: string[], groups?: string[]): Promise<{ message: string; user: UserInfo }> =>
    api.post('/users', { accessKey, policies, groups }).then(res => res.data),
  
  get: (accessKey: string): Promise<UserInfo> =>
    api.get(`/users/${accessKey}`).then(res => res.data),
  
  update: (accessKey: string, updates: Partial<UserInfo>): Promise<{ message: string; user: UserInfo }> =>
    api.put(`/users/${accessKey}`, updates).then(res => res.data),
  
  delete: (accessKey: string): Promise<{ message: string; accessKey: string }> =>
    api.delete(`/users/${accessKey}`).then(res => res.data),
  
  updateStatus: (accessKey: string, status: 'enabled' | 'disabled'): Promise<{ message: string; user: UserInfo }> =>
    api.patch(`/users/${accessKey}/status`, { status }).then(res => res.data),
  
  attachPolicies: (accessKey: string, policies: string[]): Promise<{ message: string; user: UserInfo }> =>
    api.post(`/users/${accessKey}/policies`, { policies }).then(res => res.data),
  
  detachPolicies: (accessKey: string, policies: string[]): Promise<{ message: string; user: UserInfo }> =>
    api.delete(`/users/${accessKey}/policies`, { data: { policies } }).then(res => res.data),
  
  changePassword: (accessKey: string, newPassword: string, confirmPassword: string): Promise<{ message: string }> =>
    api.post(`/users/${accessKey}/change-password`, { newPassword, confirmPassword }).then(res => res.data),
  
  assignGroups: (accessKey: string, groups: string[]): Promise<{ message: string; user: UserInfo; assignedGroups: string[] }> =>
    api.post(`/users/${accessKey}/groups`, { groups }).then(res => res.data),
  
  removeGroups: (accessKey: string, groups: string[]): Promise<{ message: string; user: UserInfo; removedGroups: string[] }> =>
    api.delete(`/users/${accessKey}/groups`, { data: { groups } }).then(res => res.data),
  
  getServiceAccounts: (accessKey: string): Promise<{ serviceAccounts: AccessKey[]; count: number }> =>
    api.get(`/users/${accessKey}/service-accounts`).then(res => res.data)
}

// Groups API
export const groupsApi = {
  list: (): Promise<{ groups: string[]; count: number }> =>
    api.get('/groups').then(res => res.data),
  
  create: (name: string, description?: string, members?: string[], policies?: string[]): Promise<{ message: string; group: Group }> =>
    api.post('/groups', { name, description, members, policies }).then(res => res.data),
  
  get: (groupName: string): Promise<Group> =>
    api.get(`/groups/${groupName}`).then(res => res.data),
  
  update: (groupName: string, updates: Partial<Group>): Promise<{ message: string; group: Group }> =>
    api.put(`/groups/${groupName}`, updates).then(res => res.data),
  
  delete: (groupName: string): Promise<{ message: string; groupName: string }> =>
    api.delete(`/groups/${groupName}`).then(res => res.data),
  
  addMembers: (groupName: string, members: string[]): Promise<{ message: string; group: Group }> =>
    api.post(`/groups/${groupName}/members`, { members }).then(res => res.data),
  
  removeMembers: (groupName: string, members: string[]): Promise<{ message: string; group: Group }> =>
    api.delete(`/groups/${groupName}/members`, { data: { members } }).then(res => res.data),
  
  attachPolicies: (groupName: string, policies: string[]): Promise<{ message: string; group: Group }> =>
    api.post(`/groups/${groupName}/policies`, { policies }).then(res => res.data),
  
  detachPolicies: (groupName: string, policies: string[]): Promise<{ message: string; group: Group }> =>
    api.delete(`/groups/${groupName}/policies`, { data: { policies } }).then(res => res.data)
}

export default api
