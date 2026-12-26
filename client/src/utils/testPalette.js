// Helpers for the exam question navigator: which questions are answered,
// which the student marked for review. Marks are only a personal reminder
// (kept in sessionStorage so a refresh does not lose them); they are never
// sent to the server and never affect scoring or submission.

const key = (roundId) => `test-review-flags:${roundId}`;

export function loadFlags(roundId) {
  try {
    const raw = window.sessionStorage.getItem(key(roundId));
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.map(String) : [];
  } catch {
    return [];
  }
}

export function saveFlags(roundId, ids) {
  try {
    window.sessionStorage.setItem(key(roundId), JSON.stringify(ids));
  } catch {
    /* storage can be unavailable; the marks then last for this page view only */
  }
}

export function toggleFlag(flagged, questionId) {
  const id = String(questionId);
  return flagged.includes(id) ? flagged.filter((f) => f !== id) : [...flagged, id];
}

export function paletteCounts(questions = [], answers = {}, flagged = []) {
  const ids = questions.map((q) => String(q._id));
  const answered = ids.filter((id) => answers[id] !== undefined).length;
  const marked = ids.filter((id) => flagged.includes(id));
  return {
    total: ids.length,
    answered,
    unanswered: ids.length - answered,
    marked: marked.length,
    markedUnanswered: marked.filter((id) => answers[id] === undefined).length,
  };
}

/** Visual state of one number in the navigator. */
export function cellState(question, index, { answers = {}, flagged = [], currentIndex = 0 }) {
  const id = String(question._id);
  return {
    current: index === currentIndex,
    answered: answers[id] !== undefined,
    marked: flagged.includes(id),
  };
}
