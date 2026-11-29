const CHECKS = {
  'proj-sql-2': [/join/i, /sum\s*\(/i, /group\s+by/i, /order\s+by[\s\S]*desc/i, /limit\s+3|top\s+3|fetch\s+first\s+3/i, /2025/],
  'proj-sql-3': [/sum\s*\(/i, /group\s+by/i, /over\s*\(/i, /order\s+by/i, /2025/],
  'proj-python-2': [/def\s+top_words/i, /lower\s*\(/i, /counter|dict|\{\}|\.get\(/i, /sort|most_common/i, /return/i],
};

function proofFallback(projectId, submission) {
  const checks = CHECKS[projectId];
  if (!checks) return null;
  const hit = checks.filter((r) => r.test(submission)).length;
  const ratio = hit / checks.length;
  const score = ratio === 1 ? 2 : ratio >= 0.6 ? 1 : 0;
  return {
    score,
    evidence: `Rule-based check: ${hit} of ${checks.length} expected parts found in your submission.`,
    feedback:
      score === 2
        ? 'Every expected part of the solution is present. An AI or human review would check correctness in more depth.'
        : 'Some expected parts are missing. Re-read the task and make sure your answer covers each requirement.',
    nextSuggestion: score === 2 ? 'Move on to the next phase.' : 'Revise your answer and submit again.',
  };
}

module.exports = { proofFallback };