/** Deterministic message drafts. Used directly now; an AI drafter can later replace it with this as fallback. */
const MAX_MESSAGE_LENGTH = 500;

const formatDeadline = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  });

function templateDraft(suggestion) {
  if (suggestion.action?.kind !== 'notify_students') return '';
  const label = suggestion.driveLabel || 'a campus drive';
  const when = suggestion.evidence?.deadline ? ` by ${formatDeadline(suggestion.evidence.deadline)} IST` : ' soon';
  return `Reminder: applications for ${label} close${when}. You are eligible but haven't applied yet. Apply from the Drives page before the deadline.`.slice(0, MAX_MESSAGE_LENGTH);
}

module.exports = { templateDraft, MAX_MESSAGE_LENGTH };
