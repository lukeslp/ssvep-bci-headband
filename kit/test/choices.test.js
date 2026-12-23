import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChoices } from '../src/choices.js';

test('a selection keeps its label and can only be proposed once', () => {
  const api = createChoices();
  const original = { id: 'word', label: 'home' };
  const round = api.begin(1, [original]);
  original.label = 'here';
  assert.equal(api.propose(round, 1, 'word').label, 'home');
  assert.equal(api.propose(round, 1, 'word'), null);
});
test('late input leaves the latest selection alone', () => {
  const api = createChoices();
  const controls = [{ id: 'stay', label: 'Stay' }];
  const old = api.begin(1, controls);
  const fresh = api.begin(1, controls);
  assert.equal(api.propose(old, 1, 'stay'), null);
  assert.equal(api.propose(fresh, 1, 'stay').id, 'stay');
});
test('changed context, pause, abstention and unknown targets yield no proposal', () => {
  const api = createChoices();
  const begin = () => api.begin(1, [{ id: 'a', label: 'A' }]);
  const paused = begin();
  api.cancel();
  assert.equal(api.propose(paused, 1, 'a'), null);
  assert.equal(api.propose(begin(), 2, 'a'), null);
  assert.equal(api.propose(begin(), 1, null), null);
  assert.equal(api.propose(begin(), 1, 'b'), null);
  const item = { id: 'a', label: 'A' };
  assert.throws(() => api.begin(1, [item, item]), /unique/);
});
