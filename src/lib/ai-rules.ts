/**
 * Decision rules for AI-checked homework (CLAUDE.md 7.5). These are DEFAULTS:
 * the founder confirms the real values after the accuracy test (section 9).
 * BACKEND: the same values live in per-organisation settings.
 */
/** At or above this confidence, homework may be marked "checked with AI help". */
export const CONFIDENCE_THRESHOLD = 0.85;
/** Share of questions attempted needed for an automatic result. */
export const COMPLETENESS_THRESHOLD = 0.8;
