/* eslint-disable no-console */
/**
 * Maintenance script: "start from zero" level reset for one learner.
 *   npx tsx scripts/reset-level.ts <email|id>           → show what would change (dry run)
 *   npx tsx scripts/reset-level.ts <email|id> --apply   → perform the reset
 *
 * The same operation the app exposes at POST /api/level/reset (profile page →
 * «شروع از صفر»). Sets level + placement floor to A1, zeroes skill mastery and
 * records the reset moment so only new evidence counts for future promotions.
 */
import { getDb } from '@/lib/db';
import { assessLevel, resetLearnerLevel } from '@/lib/learning/level';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const target = args.find((a) => !a.startsWith('--'));
if (!target) {
  console.error('Usage: npx tsx scripts/reset-level.ts <email|id> [--apply]');
  process.exit(1);
}

const db = getDb();
const byId = /^\d+$/.test(target);
const user = db
  .prepare(byId ? `SELECT id, email, name, level, placement_level FROM users WHERE id = ?` : `SELECT id, email, name, level, placement_level FROM users WHERE lower(email) = lower(?)`)
  .get(byId ? Number(target) : target) as
  | { id: number; email: string; name: string; level: string; placement_level: string | null }
  | undefined;
if (!user) {
  console.error(`User not found: ${target}`);
  process.exit(1);
}

const before = assessLevel(db, user.id);
console.log(`#${user.id} ${user.name} <${user.email}>`);
console.log(`  level=${user.level} placement=${user.placement_level ?? '-'} (assessed proposed=${before.proposedLevel}, points=${before.evidence.points}, days=${before.evidence.activeDays})`);

if (!apply) {
  console.log('Dry run — nothing written. Re-run with --apply to reset this learner to A1 (start from zero).');
  process.exit(0);
}

const res = resetLearnerLevel(db, user.id);
const after = assessLevel(db, user.id);
console.log(`✔ Reset: level ${res.previousLevel} → ${res.level}, placement floor ${res.previousBaseline} → ${res.level}, resetAt=${res.resetAt}`);
console.log(`  after: proposed=${after.proposedLevel} (${after.direction}) skillsOk=${after.skillsOkCount}/${after.skillsTotal} evidence=${after.evidence.points}`);
