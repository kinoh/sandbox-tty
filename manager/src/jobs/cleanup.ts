import { SessionRepository } from '../db/sessions.js';
import { DockerClient } from '../docker/client.js';

export class CleanupJob {
  private intervalId: NodeJS.Timeout | null = null;

  constructor(
    private sessionRepo: SessionRepository,
    private dockerClient: DockerClient,
    private intervalMinutes: number = 1
  ) {}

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

    console.log(`Cleanup job: found ${staleSessions.length} stale container(s)`);

    for (const session of staleSessions) {
      try {
        if (session.container_id) {
          console.log(`Stopping container for session ${session.id} (${session.name})`);
          await this.dockerClient.stopContainer(session.container_id);
        }

        this.sessionRepo.updateStatus(session.id, 'stopped');
        console.log(`Session ${session.id} marked as stopped`);
      } catch (error) {
        console.error(`Failed to stop container for session ${session.id}:`, error);
      }
    }
  }
}
