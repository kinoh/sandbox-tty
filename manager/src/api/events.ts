import { Router, Request, Response } from 'express';
import { SessionRepository } from '../db/sessions.js';

export function createEventsRouter(sessionRepo: SessionRepository): Router {
  const router = Router();

  router.post('/login', (req: Request, res: Response) => {
    try {
      const { devid } = req.body;

      if (!devid || typeof devid !== 'string') {
        res.status(400).json({ error: 'devid is required' });
        return;
      }

      const session = sessionRepo.findByDevid(devid);
      if (!session) {
        console.warn(`Login event for unknown devid: ${devid}`);
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.status !== 'running') {
        console.warn(`Login event for stopped session: ${devid}`);
        res.status(400).json({ error: 'Session is not running' });
        return;
      }

      const newActiveCount = session.active_count + 1;
      sessionRepo.updateActiveCount(devid, newActiveCount, null);

      console.log(`Login: ${devid} (${session.name}), active_count: ${newActiveCount}`);
      res.status(200).json({ ok: true });
    } catch (error) {
      console.error('Failed to process login event:', error);
      res.status(500).json({ error: 'Failed to process login event' });
    }
  });

  router.post('/logout', (req: Request, res: Response) => {
    try {
      const { devid } = req.body;

      if (!devid || typeof devid !== 'string') {
        res.status(400).json({ error: 'devid is required' });
        return;
      }

      const session = sessionRepo.findByDevid(devid);
      if (!session) {
        console.warn(`Logout event for unknown devid: ${devid}`);
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.status !== 'running' && session.status !== 'stopping') {
        console.warn(`Logout event for stopped session: ${devid}`);
        res.status(400).json({ error: 'Session is not running' });
        return;
      }

      const newActiveCount = Math.max(0, session.active_count - 1);
      const lastDisconnectAt = newActiveCount === 0 ? new Date().toISOString() : null;

      sessionRepo.updateActiveCount(devid, newActiveCount, lastDisconnectAt);

      console.log(`Logout: ${devid} (${session.name}), active_count: ${newActiveCount}`);
      res.status(200).json({ ok: true });
    } catch (error) {
      console.error('Failed to process logout event:', error);
      res.status(500).json({ error: 'Failed to process logout event' });
    }
  });

  return router;
}
