/* eslint-disable no-console */
/**
 * One-off / maintenance script: align every user's stored level with the
 * proof-based level engine (src/lib/learning/level.ts).
 *   npx tsx scripts/sync-levels.ts           → report only (dry run)
 *   npx tsx scripts/sync-levels.ts --apply   → write corrections (silent, no notifications)
 */
import { getDb } from '@/lib/db';
import { assessLevel } from '@/lib/learning/level';

const apply = process.argv.includes('--apply');
const db = getDb();
const users = db.prepare(`SELECT id, name, role, level, placement_level FROM users ORDER BY id`).all() as Array<{
  id: number; name: string; role: string; level: string; placement_level: string | null;
}>;
let changed = 0;
for (const u of users) {
  const a = assessLevel(db, u.id);
  if (a.proposedLevel !== u.level) {
    changed += 1;
    console.log(`#${u.id} ${u.name} (${u.role}): ${u.level} → ${a.proposedLevel} [${a.direction}] points=${a.evidence.points} days=${a.evidence.activeDays} overall=${a.overall}`);
    if (apply) {
      db.prepare(`UPDATE users SET level = ?, updated_at = ? WHERE id = ?`).run(a.proposedLevel, new Date().toISOString(), u.id);
    }
  }
}
console.log(`${apply ? 'Applied' : 'Dry run:'} ${changed} user(s) differ from the proof-based level.`);
