import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { SessionRepository } from '../db/sessions.js';
import { DockerClient } from '../docker/client.js';
import { ResourceAdmission } from '../admission/resource.js';
import { generateDevid } from '../db/devid.js';
import { Session } from '../db/schema.js';

export interface Config {
  rttyHost: string;
  rttyPort: number;
  rttyToken: string;
  managerUrl: string;
  containerImage: string;
  containerUser: string;
  containerNetwork: string;
  rttyBaseUrl?: string;
}

// Serialize container creation to avoid races
let creationLock = Promise.resolve();

export function createSessionsRouter(
  sessionRepo: SessionRepository,
  dockerClient: DockerClient,
  resourceAdmission: ResourceAdmission,
  config: Config
): Router {
  const router = Router();

  router.post('/', async (req: Request, res: Response) => {
    try {
      const { name } = req.body;

      if (!name || typeof name !== 'string') {
        res.status(400).json({ error: 'name is required' });
        return;
      }

      const trimmedName = name.trim();
      if (trimmedName.length < 1 || trimmedName.length > 64) {
        res.status(400).json({ error: 'name must be 1-64 characters after trimming' });
        return;
      }

      // Check for duplicate running session
      const existing = sessionRepo.findRunningByName(trimmedName);
      if (existing) {
        res.status(409).json({ error: 'A session with this name is already running' });
        return;
      }

      // Serialize creation
      await (creationLock = creationLock.then(async () => {
        // Check resource admission
        const admission = await resourceAdmission.checkAdmission('1g', '1');
        if (!admission.allowed) {
          res.status(503).json({ error: admission.reason });
          return;
        }

        const id = randomUUID();
        const devid = generateDevid();
        const now = new Date().toISOString();

        const session: Session = {
          id,
          name: trimmedName,
          devid,
          container_id: null,
          status: 'running',
          active_count: 0,
          last_disconnect_at: null,
          created_at: now,
          updated_at: now
        };

        // Create database record first
        sessionRepo.create(session);

        // Create container
        try {
          const containerId = await dockerClient.createContainer({
            devid,
            image: config.containerImage,
            rttyHost: config.rttyHost,
            rttyPort: config.rttyPort,
            rttyToken: config.rttyToken,
            managerUrl: config.managerUrl,
            user: config.containerUser,
            network: config.containerNetwork,
            memory: '1g',
            cpus: '1',
            pidsLimit: 1024,
            mounts: [
              {
                Source: 'claude-storage',
                Target: '/var/lib/claude-storage',
                Type: 'volume'
              }
            ]
          });

          sessionRepo.updateContainerId(id, containerId);

          const connectUrl = config.rttyBaseUrl
            ? `${config.rttyBaseUrl}/rtty/${devid}`
            : `/rtty/${devid}`;

          res.status(201).json({
            id,
            name: trimmedName,
            devid,
            status: 'running',
            connect_url: connectUrl,
            active_count: 0,
            last_disconnect_at: null
          });
        } catch (error) {
          // Rollback: mark session as stopped
          sessionRepo.updateStatus(id, 'stopped');
          throw error;
        }
      }));
    } catch (error) {
      console.error('Failed to create session:', error);
      res.status(500).json({ error: 'Failed to create session' });
    }
  });

  router.get('/', (req: Request, res: Response) => {
    try {
      const sessions = sessionRepo.findAll();
      res.json(sessions);
    } catch (error) {
      console.error('Failed to list sessions:', error);
      res.status(500).json({ error: 'Failed to list sessions' });
    }
  });

  router.post('/:id/stop', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const session = sessionRepo.findById(id);

      if (!session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.status === 'stopped') {
        res.status(400).json({ error: 'Session already stopped' });
        return;
      }

      if (session.status === 'stopping') {
        res.json({ status: 'stopping' });
        return;
      }

      sessionRepo.updateStatus(id, 'stopping');
      res.json({ status: 'stopping' });

      void (async () => {
        try {
          if (session.container_id) {
            await dockerClient.stopContainer(session.container_id);
          }

          sessionRepo.markStopped(id);
        } catch (error) {
          console.error(`Failed to stop session ${id}:`, error);
          sessionRepo.updateStatus(id, 'running');
        }
      })();
    } catch (error) {
      console.error(`Failed to stop session ${req.params.id}:`, error);
      res.status(500).json({ error: 'Failed to stop session' });
    }
  });

  return router;
}
