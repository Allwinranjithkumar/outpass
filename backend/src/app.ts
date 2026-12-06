import express from 'express';
import cors from 'cors';
import type { AppConfig } from './config.js';
import { PortalError, type PortalClient } from './portal/interface.js';
import { MockPortalClient } from './portal/mockClient.js';
import { RealPortalClient } from './portal/realClient.js';
import { JsonPresetStore } from './store/jsonStore.js';
import { createAuthRouter } from './routes/auth.js';
import { createLeavesRouter } from './routes/leaves.js';
import { createPresetsRouter } from './routes/presets.js';

export interface AppDependencies {
  config: AppConfig;
  portal?: PortalClient;
  presetStore?: JsonPresetStore;
}

export function createApp({ config, portal, presetStore }: AppDependencies) {
  const app = express();

  const portalClient: PortalClient =
    portal ??
    (config.portalMode === 'real'
      ? new RealPortalClient(config.portalBaseUrl)
      : new MockPortalClient());

  const store = presetStore ?? new JsonPresetStore(config.presetsFile);

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: config.portalMode,
      minPollIntervalSeconds: config.minPollIntervalSeconds,
    });
  });

  app.use('/api/auth', createAuthRouter(portalClient));
  app.use('/api/leaves', createLeavesRouter(portalClient));
  app.use('/api/presets', createPresetsRouter(store));

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof PortalError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Internal server error';
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  );

  return app;
}
