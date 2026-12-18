import type { DB } from '@/lib/db';
import { scheduleCard, gradeFromAnswer, type SrsState } from './srs';
import { recordSkillEvidence, logActivity, evaluateAchievements } from './engine';
import { markPlanItemDone, dueReviewCount } from './planner';
import { uid } from '@/lib/utils';

/**
 * Vocabulary review grading — server-authoritative
 * ────────────────────────────────────────────────
 * When a review card is served, a single-use receipt row is created holding
 * the correct option index for the exact option list that was shown. The
 * learner submits the receipt id + chosen index; correctness is decided here.
 */

export const RECEIPT_TTL_MS = 2 * 60 * 60 * 1000;

export interface ReviewReceipt {
  id: string;
  user_id: number;
  vocab_id: number;
  answer_index: number;
  option_count: number;
  created_at: string;
  used_at: string | null;
}

export function createReviewReceipt(db: DB, userId: number, vocabId: number, answerIndex: number, optionCount: number): string {
  const id = uid('rcp_');
  const now = new Date();
  db.prepare(`DELETE FROM review_receipts WHERE user_id = ? AND (used_at IS NOT NULL OR created_at < ?)`).run(
    userId, new Date(now.getTime() - RECEIPT_TTL_MS).toISOString(),
  );
  db.prepare(`INSERT INTO review_receipts (id, user_id, vocab_id, answer_index, option_count, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(
    id, userId, vocabId, answerIndex, optionCount, now.toISOString(),
  );
  return id;
}

export interface GradeReviewInput {
  userId: number;
  receiptId: string;
  choiceIndex: number;
  timeMs?: number;
  feedback?: 'easy' | 'hard';
}

export type GradeReviewOutcome =
  | {
      ok: true;
      data: {
        vocabId: number;
        correct: boolean;
        correctIndex: number;
        next: ReturnType<typeof scheduleCard>;
        scheduledDays: number;
        status: string;
        remaining: number;
        activity: ReturnType<typeof logActivity> | null;
        newAchievements: ReturnType<typeof evaluateAchievements>;
      };
    }
  | { ok: false; status: number; message: string };

export function gradeReviewCard(db: DB, input: GradeReviewInput): GradeReviewOutcome {
  const receipt = db.prepare(`SELECT * FROM review_receipts WHERE id = ? AND user_id = ?`).get(input.receiptId, input.userId) as ReviewReceipt | undefined;
  if (!receipt) return { ok: false, status: 404, message: 'این کارت مرور منقضی شده است. کارت‌ها را دوباره بارگذاری کن.' };
  if (receipt.used_at) return { ok: false, status: 409, message: 'این کارت قبلاً ثبت شده است.' };
  if (Date.now() - new Date(receipt.created_at).getTime() > RECEIPT_TTL_MS) {
    return { ok: false, status: 410, message: 'این کارت مرور منقضی شده است. کارت‌ها را دوباره بارگذاری کن.' };
  }

  const vocabId = receipt.vocab_id;
  const answered = Number.isInteger(input.choiceIndex) && input.choiceIndex >= 0 && input.choiceIndex < receipt.option_count;
  const correct = answered && input.choiceIndex === receipt.answer_index;
  const timeMs = Math.max(0, Math.min(10 * 60_000, Number(input.timeMs || 0)));

  const uv = db.prepare(`SELECT * FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?`).get(input.userId, vocabId) as
    | { ease: number; interval_days: number; repetitions: number; lapses: number; due_at: string; status: string }
    | undefined;
  if (!uv) return { ok: false, status: 404, message: 'این واژه در فهرست مرور شما نیست.' };

  const state: SrsState = {
    ease: uv.ease, intervalDays: uv.interval_days, repetitions: uv.repetitions, lapses: uv.lapses,
    dueAt: uv.due_at, status: uv.status as SrsState['status'],
  };
  let quality = gradeFromAnswer(correct, timeMs);
  if (correct && input.feedback === 'easy') quality = Math.min(5, quality + 1);
  if (correct && input.feedback === 'hard') quality = Math.max(3, quality - 1);
  const next = scheduleCard(state, quality);
  const now = new Date().toISOString();

  db.prepare(`UPDATE review_receipts SET used_at = ? WHERE id = ?`).run(now, receipt.id);
  db.prepare(
    `UPDATE user_vocabulary SET ease = ?, interval_days = ?, repetitions = ?, lapses = ?, due_at = ?, status = ?, last_reviewed_at = ?,
       correct_count = correct_count + ?, wrong_count = wrong_count + ? WHERE user_id = ? AND vocab_id = ?`,
  ).run(next.ease, next.intervalDays, next.repetitions, next.lapses, next.dueAt, next.status, now, correct ? 1 : 0, correct ? 0 : 1, input.userId, vocabId);

  recordSkillEvidence(db, input.userId, 'vocab', correct ? (quality >= 4 ? 100 : 85) : 25, 0.08);

  const remaining = dueReviewCount(db, input.userId);
  let activity: ReturnType<typeof logActivity> | null = null;
  if (remaining === 0) {
    activity = logActivity(db, input.userId, { kind: 'review', labelFa: 'مرور هوشمند واژگان', xp: 15, minutes: 4, score: 80 });
    markPlanItemDone(db, input.userId, 'review-due');
  }

  return {
    ok: true,
    data: {
      vocabId,
      correct,
      correctIndex: receipt.answer_index,
      next,
      scheduledDays: next.scheduledDays,
      status: next.status,
      remaining,
      activity,
      newAchievements: evaluateAchievements(db, input.userId),
    },
  };
}
