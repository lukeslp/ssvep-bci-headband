// One active selection at a time. The host owns the draft, layout and actions.
export function createChoices() {
  let pending;
  function cancel() { pending = undefined; }
  function begin(revision, controls) {
    cancel();
    if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError('expected a nonnegative revision');
    const ids = new Set();
    const snapshot = controls.map(({ id, label }) => {
      if (typeof id !== 'string' || !id.trim() || ids.has(id)) throw new TypeError('expected unique control IDs');
      if (typeof label !== 'string' || !label.trim()) throw new TypeError('expected a label');
      ids.add(id);
      return Object.freeze({ id, label });
    });
    const round = Object.freeze({ revision, controls: Object.freeze(snapshot) });
    pending = round;
    return round;
  }
  // Return a proposal once. Late input cannot consume a newer round.
  function propose(round, currentRevision, id) {
    if (!pending || pending !== round) return null;
    cancel();
    if (round.revision !== currentRevision) return null;
    return round.controls.find(control => control.id === id) ?? null;
  }
  return { begin, propose, cancel };
}
