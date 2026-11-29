const { z } = require('zod');
const { isRole } = require('./catalog');

// Long strings are truncated, not rejected, so a chatty model doesn't trigger retries.
const text = (max) => z.string().trim().min(1).transform((s) => s.slice(0, max));
const score03 = z.number().transform((n) => Math.max(0, Math.min(3, Math.round(n))));

const recommendSchema = z
  .object({
    suggestions: z
      .array(z.object({ roleId: z.string(), fitReason: text(400), firstStep: text(300) }))
      .min(1),
  })
  .transform((d) => {
    const seen = new Set();
    const suggestions = d.suggestions
      .filter((s) => isRole(s.roleId) && !seen.has(s.roleId) && seen.add(s.roleId))
      .slice(0, 3);
    return { suggestions };
  })
  .refine((d) => d.suggestions.length > 0, { message: 'no valid roleId returned' });

// shortQuestions: catalog questions that were sent to the grader.
const makeGradeSchema = (shortQuestions) => {
  const byId = new Map(shortQuestions.map((q) => [q.id, q]));
  return z
    .object({
      grades: z.array(
        z.object({
          questionId: z.string(),
          score: score03,
          evidence: text(300),
          misconception: z.string().nullable().optional(),
        })
      ),
    })
    .transform((d) => ({
      grades: d.grades
        .filter((g) => byId.has(g.questionId))
        .map((g) => ({
          questionId: g.questionId,
          skillId: byId.get(g.questionId).skillId, // never trust the model's skillId
          score: g.score,
          evidence: g.evidence,
          misconception: g.misconception || null,
        })),
    }))
    .refine((d) => new Set(d.grades.map((g) => g.questionId)).size === byId.size, {
      message: 'every question must be graded exactly once',
    });
};

const roadmapSchema = z.object({
  summary: text(300),
  phases: z
    .array(
      z.object({
        focusSkillIds: z.array(z.string()).min(1).max(3),
        durationWeeks: z.number().int().min(1).max(12),
        why: text(400),
        estimatedHours: z.number().min(1).max(500),
        resourceIds: z.array(z.string()).max(5).default([]),
        projectId: z.string().nullable().optional(),
      })
    )
    .min(1)
    .max(8),
});

const proofSchema = z.object({
  score: score03,
  evidence: text(300),
  feedback: text(600),
  nextSuggestion: text(300),
});

module.exports = { recommendSchema, makeGradeSchema, roadmapSchema, proofSchema };