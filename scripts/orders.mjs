// Lists orders with delivery details. Run: npm run orders            (paid and needing review)
//                                        npm run orders -- --all    (everything)
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';

const file = process.env.ORDERS_DB || '.data/orders.db';
if (!existsSync(file)) { console.log('No orders yet.'); process.exit(0); }
const where = process.argv.includes('--all') ? '' : "WHERE status IN ('paid','review')";
const rows = new DatabaseSync(file).prepare(`SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT 200`).all();
if (!rows.length) console.log('No matching orders.');
for (const o of rows) {
  const c = JSON.parse(o.customer);
  const items = JSON.parse(o.items).map(i => `${i.qty}x ${i.id}`).join(', ');
  console.log(`${o.created_at}  ${o.status.toUpperCase()}  ${o.ref}  ${o.currency} ${(o.total / 100).toFixed(2)}  ${o.provider} ${o.gateway_ref || ''}
  ${items}
  ${c.name}, ${c.phone}, ${o.email}
  ${c.address}, ${c.city}\n`);
}
