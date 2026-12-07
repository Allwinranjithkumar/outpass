import { Router } from 'express';
import type { PortalClient } from '../portal/interface.js';

export function createAuthRouter(portal: PortalClient): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.json(portal.getSessionInfo());
  });

  router.get('/demo-students', (_req, res) => {
    const students = portal.getDemoStudents ? portal.getDemoStudents() : [];
    res.json({ students });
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

  router.patch('/profile', async (req, res, next) => {
    try {
      if (!portal.updateProfile) {
        res.status(501).json({
          error: 'Profile editing is not supported in this mode.',
          code: 'NOT_SUPPORTED',
        });
        return;
      }
      const session = await portal.updateProfile({
        studentName: typeof req.body?.studentName === 'string' ? req.body.studentName : undefined,
        department: typeof req.body?.department === 'string' ? req.body.department : undefined,
        year: typeof req.body?.year === 'string' ? req.body.year : undefined,
        hostelRoom: typeof req.body?.hostelRoom === 'string' ? req.body.hostelRoom : undefined,
      });
      res.json(session);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
