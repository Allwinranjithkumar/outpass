import { Router } from 'express';
import type { CreatePresetInput } from '@hostel-leave/shared';
import type { JsonPresetStore } from '../store/jsonStore.js';

export function createPresetsRouter(store: JsonPresetStore): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const presets = await store.list();
      res.json({ presets });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Partial<CreatePresetInput>;
      if (!body.name?.trim() || !body.leaveType || !body.reason?.trim() || !body.approvalFrom) {
        res.status(400).json({
          error: 'Preset name, leaveType, approvalFrom, and reason are required.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const preset = await store.create({
        name: body.name.trim(),
        leaveType: body.leaveType,
        parentCommunication: body.parentCommunication ?? 'WhatsApp',
        approvalFrom: body.approvalFrom,
        reason: body.reason.trim(),
        defaultDurationHours: Number(body.defaultDurationHours ?? 2),
        hourWise: Boolean(body.hourWise),
        isHalfDay: Boolean(body.isHalfDay),
        session: body.isHalfDay ? body.session : undefined,
      });
      res.status(201).json({ preset });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const removed = await store.remove(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Preset not found', code: 'NOT_FOUND' });
        return;
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
