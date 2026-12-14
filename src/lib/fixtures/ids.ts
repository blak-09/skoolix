import type { TestCopy } from "@/lib/api/types";

/**
 * Small constants about the sample data. Kept apart from build.ts so that pages
 * can use them without loading the whole sample-data generator.
 */
export const DB_VERSION = 4;
export const PRIVACY_NOTICE_VERSION = "2026-12-draft-1";

/** Fixed ids for the people the demo logs in as. */
export const DEMO = {
  orgId: "org-sunrise",
  adminId: "adm-1",
  teacherId: "t-meena",
  parentId: "p-asha",
  childIds: ["s-aarav", "s-ira"] as const,
} as const;

/** A copy's total: the teacher's approved marks when they exist, otherwise the AI suggestion. */
export function sumMarks(c: TestCopy): number {
  return c.review ? Object.values(c.review.marks).reduce((a, b) => a + b, 0) : c.ai.total;
}
