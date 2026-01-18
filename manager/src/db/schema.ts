import Database from 'better-sqlite3';

export type SessionStatus = 'running' | 'stopping' | 'stopped';

export interface Session {
  id: string;
  name: string;
  devid: string;
  container_id: string | null;
  status: SessionStatus;
  active_count: number;
  last_disconnect_at: string | null;
  created_at: string;
  updated_at: string;
}

export function initDatabase(dbPath: string): Database.Database {
  const db = new Database(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      devid TEXT NOT NULL UNIQUE,
      container_id TEXT,
      status TEXT NOT NULL,
      active_count INTEGER NOT NULL DEFAULT 0,
      last_disconnect_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  return db;
}
