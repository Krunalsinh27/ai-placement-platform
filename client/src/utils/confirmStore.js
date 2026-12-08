/**
 * Promise-based confirmation dialogs.
 *
 *   if (!(await confirmAction({ title: 'Delete question', message: 'This cannot be undone.', tone: 'danger' }))) return;
 *
 * The <ConfirmHost /> component (mounted once in App) renders whatever is requested here.
 * Only one dialog is open at a time; asking again cancels the previous one.
 */
const DEFAULTS = {
  title: 'Please confirm',
  message: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  tone: 'default', // 'default' | 'danger'
};

let current = null;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

export const getConfirmState = () => current;

export const subscribeConfirm = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const confirmAction = (options = {}) =>
  new Promise((resolve) => {
    if (current) current.resolve(false);
    current = { ...DEFAULTS, ...options, resolve };
    emit();
  });

export const settleConfirm = (result) => {
  if (!current) return;
  const { resolve } = current;
  current = null;
  emit();
  resolve(Boolean(result));
};
