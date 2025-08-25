import request from 'supertest'
import express from 'express'
import { accessKeysRouter } from '../routes/accessKeys'
import { authenticateToken } from '../middleware/auth'

// Mock the auth middleware
jest.mock('../middleware/auth', () => ({
  authenticateToken: jest.fn((req, res, next) => {
    req.user = { accessKey: 'test-access-key', secretKey: 'test-secret-key' }
    next()
  })
}))

// Mock the MinIO admin service
jest.mock('../services/minioAdminService', () => ({
  createMinIOAdminService: jest.fn(() => ({
    updateAccessKey: jest.fn().mockResolvedValue({
      accessKey: 'test-key',
      status: 'enabled',
      description: 'Updated description',
      policy: '{"Version":"2012-10-17","Statement":[]}'
    }),
    getAccessKey: jest.fn().mockResolvedValue({
      accessKey: 'test-key',
      status: 'enabled',
      description: 'Test description',
      policy: '{"Version":"2012-10-17","Statement":[]}'
    })
  }))
}))

const app = express()
app.use(express.json())
app.use('/access-keys', accessKeysRouter)

describe('Access Keys API', () => {
  describe('PUT /:accessKey', () => {
    it('should update access key with policy', async () => {
      const response = await request(app)
        .put('/access-keys/test-key')
        .send({
          name: 'Updated Name',
          description: 'Updated description',
          policy: '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::test-bucket/*"}]}',
          status: 'enabled'
        })
        .expect(200)

      expect(response.body.message).toBe('Access key updated successfully')
      expect(response.body.accessKey).toBeDefined()
    })

    it('should update access key without policy', async () => {
      const response = await request(app)
        .put('/access-keys/test-key')
        .send({
          name: 'Updated Name',
          description: 'Updated description',
          status: 'enabled'
        })
        .expect(200)

      expect(response.body.message).toBe('Access key updated successfully')
    })

    it('should validate policy JSON format', async () => {
      const response = await request(app)
        .put('/access-keys/test-key')
        .send({
          policy: 'invalid json',
          status: 'enabled'
        })
        .expect(400)

      expect(response.body.error).toBeDefined()
    })
  })
})
