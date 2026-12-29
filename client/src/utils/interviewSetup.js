// Helpers for the one-step "Set up interviews" form. No React in here.

export const DURATIONS = [15, 20, 30, 45, 60];

export function emptyInterviewerRows() {
  return [{ name: '', email: '' }];
}

// One panel per named interviewer. Blank rows are ignored.
export function buildPanelPayloads(rows = [], { venueOrLink = '', existingCount = 0 } = {}) {
  return rows
    .filter((r) => (r.name || '').trim())
    .map((r, i) => ({
      name: `Panel ${existingCount + i + 1}`,
      venueOrLink: (venueOrLink || '').trim(),
      room: '',
      capacity: 1,
      interviewers: [{ name: r.name.trim(), email: (r.email || '').trim() }],
    }));
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * How long the interviews will take, e.g. 12 candidates, 2 interviewers, 30 minutes each.
 * `startTime` is an IST "YYYY-MM-DDTHH:mm" string. Returns null until the inputs make sense.
 */
export function estimateSchedule({ candidates, panelCount, minutes, breakMinutes = 0, startTime }) {
  const c = Number(candidates);
  const p = Number(panelCount);
  const m = Number(minutes);
  const b = Number(breakMinutes) || 0;
  if (!(c > 0) || !(p > 0) || !(m > 0)) return null;
  const perPanel = Math.ceil(c / p);
  const totalMinutes = perPanel * m + (perPanel - 1) * b;
  const out = { perPanel, totalMinutes, endLabel: null, nextDay: false };
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(startTime || '');
  if (match) {
    const endMinutes = Number(match[2]) * 60 + Number(match[3]) + totalMinutes;
    out.nextDay = endMinutes >= 24 * 60;
    out.endLabel = `${pad(Math.floor((endMinutes % (24 * 60)) / 60))}:${pad(endMinutes % 60)}`;
  }
  return out;
}

export function describeDuration(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

// Returns an object of plain-language problems. Empty object means the form is fine.
export function validateInterviewSetup(form, existingPanelCount = 0, candidateCount = 0) {
  const errors = {};
  const named = (form.interviewers || []).filter((r) => (r.name || '').trim());
  if (existingPanelCount + named.length === 0) errors.interviewers = 'Add at least one interviewer.';
  const badEmail = named.find((r) => r.email && !/^\S+@\S+\.\S+$/.test(r.email.trim()));
  if (badEmail) errors.interviewers = `"${badEmail.email}" does not look like an email address.`;
  if (!form.startTime) errors.startTime = 'Choose the day and time the first interview starts.';
  const m = Number(form.minutes);
  if (!(m >= 5 && m <= 240)) errors.minutes = 'Enter between 5 and 240 minutes.';
  if (!(candidateCount > 0)) errors.candidates = 'There are no candidates in this round to schedule.';
  return errors;
}
