import Docker from 'dockerode';

export interface ContainerConfig {
  devid: string;
  image: string;
  rttyHost: string;
  rttyPort: number;
  rttyToken: string;
  managerUrl: string;
  user: string;
  network?: string;
  memory: string;
  cpus: string;
  pidsLimit: number;
  mounts: Array<{ Source: string; Target: string; Type: 'bind' | 'volume' }>;
}

export class DockerClient {
  private docker: Docker;

  constructor() {
    this.docker = new Docker({ socketPath: '/var/run/docker.sock' });
  }

  async createContainer(config: ContainerConfig): Promise<string> {
    const container = await this.docker.createContainer({
      Image: config.image,
      Cmd: [
        'rtty',
        '-I', config.devid,
        '-h', config.rttyHost,
        '-p', String(config.rttyPort),
        '-t', config.rttyToken,
        '-f', config.user,
      ],
      Env: [
        `RTTY_DEVID=${config.devid}`,
        `MANAGER_URL=${config.managerUrl}`
      ],
      HostConfig: {
        NetworkMode: config.network,
        Memory: this.parseMemory(config.memory),
        NanoCpus: this.parseCpus(config.cpus),
        PidsLimit: config.pidsLimit,
        AutoRemove: false,
        RestartPolicy: { Name: 'unless-stopped' },
        Mounts: config.mounts
      }
    });

    await container.start();
    return container.id;
  }

  async stopContainer(containerId: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    try {
      await container.stop();
    } catch (error) {
      if (!this.isIgnorableStopError(error)) {
        throw error;
      }
    }

    try {
      await container.remove();
    } catch (error) {
      if (!this.isIgnorableStopError(error)) {
        throw error;
      }
    }
  }

  async getContainerStats(containerId: string): Promise<any> {
    const container = this.docker.getContainer(containerId);
    const stats = await container.stats({ stream: false });
    return stats;
  }

  async listRunningContainers(): Promise<Docker.ContainerInfo[]> {
    return await this.docker.listContainers({ all: false });
  }

  private parseMemory(memory: string): number {
    const units: { [key: string]: number } = {
      'b': 1,
      'k': 1024,
      'm': 1024 * 1024,
      'g': 1024 * 1024 * 1024
    };

    const match = memory.toLowerCase().match(/^(\d+)([bkmg])$/);
    if (!match) {
      throw new Error(`Invalid memory format: ${memory}`);
    }

    return parseInt(match[1]) * units[match[2]];
  }

  private parseCpus(cpus: string): number {
    return parseFloat(cpus) * 1e9;
  }

  private isIgnorableStopError(error: unknown): boolean {
    const statusCode = (error as { statusCode?: number }).statusCode;
    return statusCode === 304 || statusCode === 404;
  }
}
