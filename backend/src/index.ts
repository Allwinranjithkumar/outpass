import path from 'node:path';
import dotenv from 'dotenv';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

// Load workspace-local .env first, then monorepo root .env
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const config = loadConfig();
const app = createApp({ config });

app.listen(config.port, () => {
  console.log(
    `[HostelLeave API] running on http://localhost:${config.port} (mode=${config.portalMode})`
  );
});
