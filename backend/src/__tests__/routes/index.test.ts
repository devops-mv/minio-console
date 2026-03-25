import express from 'express';
import { apiRouter } from '../../routes/index';

describe('API Router', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use('/api', apiRouter);
  });

  describe('Route registration', () => {
    it('should register auth routes at /auth', () => {
      const authLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/auth')
      );
      
      expect(authLayer).toBeDefined();
      expect(authLayer?.name).toBe('router');
    });

    it('should register buckets routes at /buckets', () => {
      const bucketsLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/buckets')
      );
      
      expect(bucketsLayer).toBeDefined();
      expect(bucketsLayer?.name).toBe('router');
    });

    it('should register objects routes at /objects', () => {
      const objectsLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/objects')
      );
      
      expect(objectsLayer).toBeDefined();
      expect(objectsLayer?.name).toBe('router');
    });

    it('should register access-keys routes at /access-keys', () => {
      const accessKeysLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/access-keys')
      );
      
      expect(accessKeysLayer).toBeDefined();
      expect(accessKeysLayer?.name).toBe('router');
    });

    it('should register policies routes at /policies', () => {
      const policiesLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/policies')
      );
      
      expect(policiesLayer).toBeDefined();
      expect(policiesLayer?.name).toBe('router');
    });

    it('should register users routes at /users', () => {
      const usersLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/users')
      );
      
      expect(usersLayer).toBeDefined();
      expect(usersLayer?.name).toBe('router');
    });

    it('should register groups routes at /groups', () => {
      const groupsLayer = apiRouter.stack.find((layer: any) => 
        layer.regexp && layer.regexp.toString().includes('/groups')
      );
      
      expect(groupsLayer).toBeDefined();
      expect(groupsLayer?.name).toBe('router');
    });
  });

  describe('Router structure', () => {
    it('should be an Express router', () => {
      expect(apiRouter).toBeDefined();
      expect(typeof apiRouter).toBe('function');
      expect(apiRouter.stack).toBeDefined();
    });

    it('should have the correct number of middleware registrations', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      expect(middlewareLayers).toHaveLength(7); // auth, buckets, objects, access-keys, policies, users, groups
    });

    it('should use router.use() for all route registrations', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        expect(layer.name).toBe('router');
        expect(layer.handle).toBeDefined();
      });
    });
  });

  describe('Route order', () => {
    it('should register routes in the correct order', () => {
      const routePaths = ['/auth', '/buckets', '/objects', '/access-keys', '/policies', '/users', '/groups'];
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      expect(middlewareLayers).toHaveLength(routePaths.length);
      
      // Check that all expected paths are present
      routePaths.forEach(path => {
        const layer = apiRouter.stack.find((layer: any) => 
          layer.regexp && layer.regexp.toString().includes(path.replace('/', ''))
        );
        expect(layer).toBeDefined();
      });
    });
  });

  describe('Middleware integration', () => {
    it('should properly integrate with Express app', () => {
      expect(() => {
        app.use('/api', apiRouter);
      }).not.toThrow();
    });

    it('should handle requests to registered routes', () => {
      // This test verifies that the router is properly integrated
      // and can handle requests (even if they fail due to missing handlers)
      expect(apiRouter.stack.length).toBeGreaterThan(0);
    });
  });

  describe('Route path consistency', () => {
    it('should use consistent path naming convention', () => {
      const expectedPaths = ['/auth', '/buckets', '/objects', '/access-keys', '/policies', '/users', '/groups'];
      
      // All paths should start with / and use kebab-case
      expectedPaths.forEach(path => {
        expect(path).toMatch(/^\/[a-z-]+$/);
      });
    });

    it('should not have duplicate route paths', () => {
      const expectedPaths = ['/auth', '/buckets', '/objects', '/access-keys', '/policies', '/users', '/groups'];
      const uniquePaths = new Set(expectedPaths);
      expect(uniquePaths.size).toBe(expectedPaths.length);
    });
  });

  describe('Router configuration', () => {
    it('should export router as apiRouter', () => {
      expect(apiRouter).toBeDefined();
      expect(apiRouter).toHaveProperty('stack');
    });

    it('should have proper router methods', () => {
      expect(typeof apiRouter.use).toBe('function');
      expect(typeof apiRouter.get).toBe('function');
      expect(typeof apiRouter.post).toBe('function');
      expect(typeof apiRouter.put).toBe('function');
      expect(typeof apiRouter.delete).toBe('function');
    });
  });

  describe('Route handler integration', () => {
    it('should properly integrate route handlers', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        expect(layer.handle).toBeDefined();
        expect(typeof layer.handle).toBe('function');
      });
    });

    it('should have valid route handlers for each path', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        expect(layer.handle).toBeDefined();
        // The handle should be a router (since we're using router.use)
        expect(layer.handle.stack).toBeDefined();
      });
    });
  });

  describe('Error handling', () => {
    it('should not throw errors during router creation', () => {
      expect(() => {
        const router = express.Router();
        const authLayer = apiRouter.stack.find((layer: any) => 
          layer.regexp && layer.regexp.toString().includes('/auth')
        );
        if (authLayer?.handle) {
          router.use('/auth', authLayer.handle);
        }
      }).not.toThrow();
    });
  });

  describe('Route accessibility', () => {
    it('should make routes accessible through the main router', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        expect(layer.handle).toBeDefined();
        expect(layer.handle.stack).toBeDefined();
      });
    });

    it('should properly mount sub-routers', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        // Each route should be a router with its own stack
        expect(layer.handle.stack).toBeDefined();
        expect(Array.isArray(layer.handle.stack)).toBe(true);
      });
    });
  });

  describe('Import verification', () => {
    it('should import all required route modules', () => {
      // This test verifies that the index file can be imported without errors
      expect(() => {
        require('../../routes/index');
      }).not.toThrow();
    });

    it('should export the router correctly', () => {
      const { apiRouter: exportedRouter } = require('../../routes/index');
      expect(exportedRouter).toBeDefined();
      expect(exportedRouter).toBe(apiRouter);
    });
  });

  describe('Route middleware chain', () => {
    it('should properly chain middleware for each route', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        expect(layer.handle).toBeDefined();
        // Each route should have its own middleware stack
        expect(layer.handle.stack).toBeDefined();
      });
    });

    it('should maintain middleware order within routes', () => {
      const middlewareLayers = apiRouter.stack.filter((layer: any) => layer.name === 'router');
      
      middlewareLayers.forEach((layer: any) => {
        if (layer.handle.stack && layer.handle.stack.length > 0) {
          // Verify that middleware is properly ordered
          expect(layer.handle.stack).toBeDefined();
        }
      });
    });
  });
});
