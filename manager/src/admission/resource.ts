import { readFile } from 'fs/promises';
import { SessionRepository } from '../db/sessions.js';

interface MemInfo {
  memTotal: number;
  memAvailable: number;
}

interface CpuUsage {
  cores: number;
  usage: number;
}

export class ResourceAdmission {
  private cpuSamples: number[] = [];
  private lastCpuCheck = 0;

  constructor(private sessionRepo: SessionRepository) {}

  async checkAdmission(memoryLimit: string, cpuLimit: string): Promise<{ allowed: boolean; reason?: string }> {
    const memBytes = this.parseMemory(memoryLimit);
    const cpuCores = parseFloat(cpuLimit);

    // Check memory admission
    const memInfo = await this.getMemInfo();
    const activeSessions = this.sessionRepo.findByStatuses(['running', 'stopping']);
    const currentMemReservation = activeSessions.reduce((acc, session) => {
      // Assume all running containers have 1g memory (could be extracted from container_id metadata)
      return acc + (1024 * 1024 * 1024);
    }, 0);

    const totalMemReservation = currentMemReservation + memBytes;
    const memLimit = memInfo.memTotal * 0.9;

    if (totalMemReservation > memLimit) {
      return {
        allowed: false,
        reason: `Memory reservation exceeded: ${totalMemReservation} > ${memLimit}`
      };
    }

    // Memory guard
    if (memInfo.memAvailable < 512 * 1024 * 1024) {
      return {
        allowed: false,
        reason: `Available memory too low: ${memInfo.memAvailable} < 512MiB`
      };
    }

    // Check CPU admission
    const cpuUsage = await this.getCpuUsage();
    const totalCpuUsage = cpuUsage.usage + cpuCores;
    const cpuThreshold = cpuUsage.cores * 1.5;

    if (totalCpuUsage > cpuThreshold) {
      return {
        allowed: false,
        reason: `CPU usage exceeded: ${totalCpuUsage} > ${cpuThreshold}`
      };
    }

    return { allowed: true };
  }

  private async getMemInfo(): Promise<MemInfo> {
    const content = await readFile('/proc/meminfo', 'utf-8');
    const lines = content.split('\n');

    let memTotal = 0;
    let memAvailable = 0;

    for (const line of lines) {
      const match = line.match(/^(\w+):\s+(\d+)/);
      if (match) {
        const [, key, value] = match;
        const bytes = parseInt(value) * 1024; // /proc/meminfo is in kB

        if (key === 'MemTotal') {
          memTotal = bytes;
        } else if (key === 'MemAvailable') {
          memAvailable = bytes;
        }
      }
    }

    return { memTotal, memAvailable };
  }

  private async getCpuUsage(): Promise<CpuUsage> {
    const content = await readFile('/proc/stat', 'utf-8');
    const lines = content.split('\n');
    const cpuLines = lines.filter(line => line.startsWith('cpu') && line !== lines[0]);
    const cores = cpuLines.length;

    const cpuLine = lines[0];
    const parts = cpuLine.split(/\s+/).slice(1).map(Number);
    const total = parts.reduce((acc, val) => acc + val, 0);
    const idle = parts[3];
    const usage = (total - idle) / total;

    // Track samples for 60-second average
    const now = Date.now();
    if (now - this.lastCpuCheck >= 1000) {
      this.cpuSamples.push(usage);
      this.lastCpuCheck = now;

      // Keep only last 60 samples
      if (this.cpuSamples.length > 60) {
        this.cpuSamples.shift();
      }
    }

    const avgUsage = this.cpuSamples.length > 0
      ? this.cpuSamples.reduce((acc, val) => acc + val, 0) / this.cpuSamples.length
      : usage;

    return { cores, usage: avgUsage * cores };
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
}
