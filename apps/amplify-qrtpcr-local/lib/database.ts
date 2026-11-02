import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

let connection: DatabaseSync | undefined;

function database() {
  if (connection) return connection;
  const directory = process.env.QRT_PCR_DATA_DIR;
  if (!directory) throw new Error("Start the app using scripts/server.mjs");
  mkdirSync(directory, { recursive: true });
  const opened = new DatabaseSync(path.join(directory, "notebook.sqlite"));
  opened.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL,
      version INTEGER NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, experiment TEXT NOT NULL,
      name TEXT NOT NULL, size INTEGER NOT NULL, stage TEXT NOT NULL, created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS records_owner_kind ON records(owner, kind);
    CREATE INDEX IF NOT EXISTS attachments_experiment ON attachments(owner, experiment);
    PRAGMA user_version = 1;
  `);
  connection = opened;
  return opened;
}

// Keep the existing parameterized record queries and optimistic transactions.
class Statement {
  private values: SQLInputValue[] = [];
  private sql: string;

  constructor(sql: string) {
    this.sql = sql;
  }

  bind(...values: SQLInputValue[]) {
    this.values = values;
    return this;
  }

  first<T = Record<string, unknown>>() {
    return (database().prepare(this.sql).get(...this.values) as T | undefined) ?? null;
  }

  all<T = Record<string, unknown>>() {
    return { results: database().prepare(this.sql).all(...this.values) as T[] };
  }

  run() {
    const result = database().prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(result.changes) } };
  }
}

export const db = {
  prepare(sql: string) {
    return new Statement(sql);
  },
  batch(statements: Statement[]) {
    const connection = database();
    connection.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map((statement) => statement.run());
      connection.exec("COMMIT");
      return results;
    } catch (error) {
      connection.exec("ROLLBACK");
      throw error;
    }
  },
};
