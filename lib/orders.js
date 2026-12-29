import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

// SQLite file store. Needs a server with a persistent disk (VPS, Railway/Render with a volume, Docker).
// For serverless hosting, replace the functions in this file with a hosted database.
let db;
function open() {
  if (db) return db;
  const file = resolve(/*turbopackIgnore: true*/ process.env.ORDERS_DB || '.data/orders.db');
  mkdirSync(dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS orders (
      ref TEXT PRIMARY KEY, email TEXT NOT NULL, provider TEXT NOT NULL, currency TEXT NOT NULL,
      total INTEGER NOT NULL, items TEXT NOT NULL, customer TEXT NOT NULL, status TEXT NOT NULL,
      gateway_id TEXT, gateway_ref TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  return db;
}
const now = () => new Date().toISOString();
const hydrate = row => row && { ...row, items: JSON.parse(row.items), customer: JSON.parse(row.customer) };

export function createOrder({ email, provider, currency, total, items, customer }) {
  const ref = `haus-${randomBytes(12).toString('hex')}`;
  const t = now();
  open().prepare(`INSERT INTO orders (ref,email,provider,currency,total,items,customer,status,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,'pending',?,?)`)
    .run(ref, email, provider, currency, total, JSON.stringify(items), JSON.stringify(customer), t, t);
  return getOrder(ref);
}

export const getOrder = ref => hydrate(open().prepare('SELECT * FROM orders WHERE ref = ?').get(String(ref)));

export function setGatewayId(ref, id) {
  open().prepare('UPDATE orders SET gateway_id = ?, updated_at = ? WHERE ref = ?').run(id, now(), ref);
}

/** A paid order can never be moved to another status. */
export function setStatus(ref, status, gatewayRef = null) {
  open().prepare(`UPDATE orders SET status = ?, gateway_ref = COALESCE(?, gateway_ref), updated_at = ?
    WHERE ref = ? AND status <> 'paid'`).run(status, gatewayRef, now(), ref);
  return getOrder(ref);
}
