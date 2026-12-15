/* eslint-disable no-console */
import { getDb } from './index';
import { SCHEMA_SQL } from './schema';

/** Apply schema (idempotent). Called by `npm run db:migrate` and on first DB access. */
export function migrate(): void {
  const db = getDb();
  db.exec(SCHEMA_SQL);
  console.log('✔ schema applied');
}

if (require.main === module) {
  migrate();
}
