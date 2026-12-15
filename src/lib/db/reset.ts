/* eslint-disable no-console */
import fs from 'node:fs';
import { getDbPath } from './index';

/** Remove the SQLite database file(s) so the next migrate/seed starts clean. */
function reset(): void {
  const p = getDbPath();
  for (const f of [p, `${p}-wal`, `${p}-shm`]) {
    if (fs.existsSync(f)) {
      fs.rmSync(f);
      console.log('removed', f);
    }
  }
}

reset();
