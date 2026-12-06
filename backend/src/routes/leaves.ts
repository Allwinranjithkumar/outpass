import { Router } from 'express';
import { validateLeaveInput } from '@hostel-leave/shared';
import type { PortalClient } from '../portal/interface.js';

export function createLeavesRouter(portal: PortalClient): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const leaves = await portal.listLeaves();
      res.json({
        leaves,
        session: portal.getSessionInfo(),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const validation = validateLeaveInput(req.body ?? {});
      if (!validation.valid) {
        res.status(400).json({
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: validation.errors,
        });
        return;
      }
      const created = await portal.applyLeave(req.body);
      res.status(201).json({ leave: created });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/approval', async (req, res, next) => {
    try {
      const steps = await portal.getApprovalDetails(req.params.id);
      res.json({ steps });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const cancelled = await portal.cancelLeave(req.params.id);
      res.json({ leave: cancelled });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
