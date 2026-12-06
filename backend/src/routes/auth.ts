import { Router } from 'express';
import type { PortalClient } from '../portal/interface.js';

export function createAuthRouter(portal: PortalClient): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.json(portal.getSessionInfo());
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { username, password } = req.body ?? {};
      const session = await portal.login(String(username ?? ''), String(password ?? ''));
      res.json(session);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', async (_req, res, next) => {
    try {
      await portal.logout();
      res.json(portal.getSessionInfo());
    } catch (err) {
      next(err);
    }
  });

  return router;
}
