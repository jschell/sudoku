// Sudoku Exchange category boundaries on original SE ratings, stored in tenths.
// Engine stars remain an internal generation/code compatibility field.
export const SE_LEVELS = Object.freeze([
  { id: 1, name: 'Easy', range: '<1.5' },
  { id: 2, name: 'Medium', range: '1.5–2.4' },
  { id: 3, name: 'Hard', range: '2.5–4.9' },
  { id: 4, name: 'Expert', range: '5.0–6.4' },
  { id: 5, name: 'Master', range: '≥6.5' },
].map(Object.freeze));
export function difficultyForScore(score) {
  if (!Number.isInteger(score) || score <= 0) return null;
  return score < 15 ? 1 : score < 25 ? 2 : score < 50 ? 3 : score < 65 ? 4 : 5;
}
export const ratingOf = (p) => p.seScore ?? p.maxScore;
export const difficultyOf = (p) => p.stars ? difficultyForScore(ratingOf(p)) : null;
export const difficultyName = (p) => SE_LEVELS.find((l) => l.id === difficultyOf(p))?.name ?? 'Unrated';

export const difficultyLabel = (p) => {
  const level = difficultyOf(p);
  return level ? `${difficultyName(p)} ${'★'.repeat(level)}` : 'Unrated';
};

// Restore audited display ratings on saved pack games without moving their legacy stats.
export function withPackRating(puzzle, pack) {
  const baseId = puzzle.id?.split('~')[0];
  const base = pack?.puzzles.find((p) => p.id === baseId);
  return base?.seScore ? { ...puzzle, seScore: base.seScore } : puzzle;
}
