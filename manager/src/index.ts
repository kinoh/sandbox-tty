import express from 'express';
import { initDatabase } from './db/schema.js';
import { SessionRepository } from './db/sessions.js';
import { DockerClient } from './docker/client.js';
import { ResourceAdmission } from './admission/resource.js';
import { CleanupJob } from './jobs/cleanup.js';
import { createSessionsRouter, Config } from './api/sessions.js';
import { createEventsRouter } from './api/events.js';

const PORT = parseInt(process.env.PORT || '3000');
const DB_PATH = process.env.DB_PATH || './data/sessions.db';
const RTTYS_USER_PORT = parseInt(process.env.RTTYS_USER_PORT || '5913');

const config: Config = {
  rttyHost: process.env.RTTYS_HOST || 'rttys',
  rttyPort: parseInt(process.env.RTTYS_PORT || '5912'),
  rttyToken: process.env.RTTYS_TOKEN || 'shared-secret',
  managerUrl: process.env.MANAGER_URL || 'http://manager:3000',
  containerImage: process.env.CONTAINER_IMAGE || 'sandbox-rtty:latest',
  containerUser: process.env.CONTAINER_USER || 'sandbox',
  containerNetwork: process.env.DOCKER_NETWORK || 'sandbox-network',
  rttyBaseUrl: process.env.RTTYS_BASE_URL
};

async function main() {
  const db = initDatabase(DB_PATH);
  const sessionRepo = new SessionRepository(db);
  const dockerClient = new DockerClient();
  const resourceAdmission = new ResourceAdmission(sessionRepo);

  const app = express();
  app.use(express.json());

  // API routes
  app.use('/sessions', createSessionsRouter(sessionRepo, dockerClient, resourceAdmission, config));
  app.use('/events', createEventsRouter(sessionRepo));

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Start cleanup job
  const cleanupJob = new CleanupJob(sessionRepo, dockerClient, 1, config.rttyHost, RTTYS_USER_PORT);
  cleanupJob.start();

  // Graceful shutdown
  process.on('SIGTERM', async () => {
    console.log('Received SIGTERM, shutting down gracefully');
    cleanupJob.stop();
    db.close();
    process.exit(0);
  });

  app.listen(PORT, () => {
    console.log(`Manager API listening on port ${PORT}`);
  });
}

main().catch((error) => {
  console.error('Failed to start manager:', error);
  process.exit(1);
});
