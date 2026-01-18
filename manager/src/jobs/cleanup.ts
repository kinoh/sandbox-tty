import { SessionRepository } from '../db/sessions.js';
import { DockerClient } from '../docker/client.js';

export class CleanupJob {
  private intervalId: NodeJS.Timeout | null = null;
  private rttyHost: string;
  private rttyUserPort: number;

  constructor(
    private sessionRepo: SessionRepository,
    private dockerClient: DockerClient,
    private intervalMinutes: number = 1,
    rttyHost: string = 'rttys',
    rttyUserPort: number = 5913
  ) {
    this.rttyHost = rttyHost;
    this.rttyUserPort = rttyUserPort;
  }

  start(): void {
    if (this.intervalId) {
      return;
    }

    console.log(`Starting cleanup job (runs every ${this.intervalMinutes} minute(s))`);

    this.intervalId = setInterval(
      () => this.run(),
      this.intervalMinutes * 60 * 1000
    );
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Stopped cleanup job');
    }
  }

  async run(): Promise<void> {
    const cutoffTime = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const staleSessions = this.sessionRepo.findStaleContainers(cutoffTime);
    const onlineDevids = await this.fetchOnlineDevids();
    const activeSessions = this.sessionRepo.findByStatuses(['running', 'stopping']);

    const targets = new Map<string, typeof activeSessions[number]>();
    for (const session of staleSessions) {
      targets.set(session.id, session);
    }

    if (onlineDevids) {
      for (const session of activeSessions) {
        if (!onlineDevids.has(session.devid)) {
          targets.set(session.id, session);
        }
      }
    } else {
      console.warn('Cleanup job: failed to fetch rttys /devs, skipping offline detection');
    }

    console.log(`Cleanup job: stopping ${targets.size} container(s)`);

    for (const session of targets.values()) {
      try {
        if (session.container_id) {
          console.log(`Stopping container for session ${session.id} (${session.name})`);
          await this.dockerClient.stopContainer(session.container_id);
        }

        this.sessionRepo.markStopped(session.id);
        console.log(`Session ${session.id} marked as stopped`);
      } catch (error) {
        console.error(`Failed to stop container for session ${session.id}:`, error);
      }
    }
  }

  private async fetchOnlineDevids(): Promise<Set<string> | null> {
    const url = `http://${this.rttyHost}:${this.rttyUserPort}/devs`;
    try {
      const response = await fetch(url, { method: 'GET' });
      if (!response.ok) {
        console.warn(`Cleanup job: rttys /devs returned ${response.status}`);
        return null;
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        console.warn('Cleanup job: invalid /devs response');
        return null;
      }

      const devids = new Set<string>();
      for (const item of data) {
        if (item && typeof item.id === 'string') {
          devids.add(item.id);
        }
      }

      return devids;
    } catch (error) {
      console.warn('Cleanup job: failed to query rttys /devs', error);
      return null;
    }
  }
}
