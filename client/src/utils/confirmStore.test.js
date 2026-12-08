import { describe, it, expect, vi } from 'vitest';
import { confirmAction, getConfirmState, settleConfirm, subscribeConfirm } from './confirmStore';

describe('confirmStore', () => {
  it('resolves true when confirmed and clears the dialog', async () => {
    const p = confirmAction({ title: 'Delete', tone: 'danger' });
    expect(getConfirmState()).toMatchObject({ title: 'Delete', tone: 'danger', cancelLabel: 'Cancel' });
    settleConfirm(true);
    await expect(p).resolves.toBe(true);
    expect(getConfirmState()).toBeNull();
  });

  it('resolves false when cancelled', async () => {
    const p = confirmAction({ message: 'Sure?' });
    settleConfirm(false);
    await expect(p).resolves.toBe(false);
  });

  it('applies defaults for missing options', () => {
    confirmAction();
    expect(getConfirmState()).toMatchObject({ title: 'Please confirm', confirmLabel: 'Confirm', tone: 'default' });
    settleConfirm(false);
  });

  it('cancels the previous dialog when a new one is requested', async () => {
    const first = confirmAction({ title: 'First' });
    const second = confirmAction({ title: 'Second' });
    await expect(first).resolves.toBe(false);
    expect(getConfirmState().title).toBe('Second');
    settleConfirm(true);
    await expect(second).resolves.toBe(true);
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    const fn = vi.fn();
    const off = subscribeConfirm(fn);
    confirmAction({ title: 'A' });
    settleConfirm(false);
    expect(fn).toHaveBeenCalledTimes(2);
    off();
    confirmAction({ title: 'B' });
    settleConfirm(false);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('ignores settle when nothing is open', () => {
    expect(() => settleConfirm(true)).not.toThrow();
  });
});
