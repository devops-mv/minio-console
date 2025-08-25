import { Router } from 'express';
import { authRouter } from './auth';
import { bucketsRouter } from './buckets';
import { objectsRouter } from './objects';
import { accessKeysRouter } from './accessKeys';
import { policiesRouter } from './policies';
import { usersRouter } from './users';
import { groupsRouter } from './groups';

const router = Router();

// API routes
router.use('/auth', authRouter);
router.use('/buckets', bucketsRouter);
router.use('/objects', objectsRouter);
router.use('/access-keys', accessKeysRouter);
router.use('/policies', policiesRouter);
router.use('/users', usersRouter);
router.use('/groups', groupsRouter);

export { router as apiRouter };
