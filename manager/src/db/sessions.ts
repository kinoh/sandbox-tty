import Database from 'better-sqlite3';
import { Session, SessionStatus } from './schema.js';

export class SessionRepository {
  constructor(private db: Database.Database) {}

  create(session: Session): void {
    const stmt = this.db.prepare(`
      INSERT INTO sessions (id, name, devid, container_id, status, active_count, last_disconnect_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      session.id,
      session.name,
      session.devid,
      session.container_id,
      session.status,
      session.active_count,
      session.last_disconnect_at,
      session.created_at,
      session.updated_at
    );
  }

  findById(id: string): Session | undefined {
    const stmt = this.db.prepare('SELECT * FROM sessions WHERE id = ?');
    return stmt.get(id) as Session | undefined;
  }

  findByDevid(devid: string): Session | undefined {
    const stmt = this.db.prepare('SELECT * FROM sessions WHERE devid = ?');
    return stmt.get(devid) as Session | undefined;
  }

  findAll(): Session[] {
    const stmt = this.db.prepare('SELECT * FROM sessions');
    return stmt.all() as Session[];
  }

  findByStatus(status: SessionStatus): Session[] {
    const stmt = this.db.prepare('SELECT * FROM sessions WHERE status = ?');
    return stmt.all(status) as Session[];
  }

  findByStatuses(statuses: SessionStatus[]): Session[] {
    if (statuses.length === 0) {
      return [];
    }

    const placeholders = statuses.map(() => '?').join(', ');
    const stmt = this.db.prepare(`SELECT * FROM sessions WHERE status IN (${placeholders})`);
    return stmt.all(...statuses) as Session[];
  }

  findRunningByName(name: string): Session | undefined {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions
      WHERE name = ?
        AND status IN ('running', 'stopping')
    `);
    return stmt.get(name) as Session | undefined;
  }

  updateStatus(id: string, status: SessionStatus): void {
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET status = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(status, new Date().toISOString(), id);
  }

  markStopped(id: string): void {
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET status = 'stopped', active_count = 0, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(new Date().toISOString(), id);
  }

  updateActiveCount(devid: string, activeCount: number, lastDisconnectAt: string | null): void {
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET active_count = ?, last_disconnect_at = ?, updated_at = ?
      WHERE devid = ?
    `);
    stmt.run(activeCount, lastDisconnectAt, new Date().toISOString(), devid);
  }

  updateContainerId(id: string, containerId: string): void {
    const stmt = this.db.prepare(`
      UPDATE sessions
      SET container_id = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(containerId, new Date().toISOString(), id);
  }

  findStaleContainers(cutoffTime: string): Session[] {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions
      WHERE status = 'running'
        AND active_count = 0
        AND last_disconnect_at IS NOT NULL
        AND last_disconnect_at < ?
    `);
    return stmt.all(cutoffTime) as Session[];
  }
}
