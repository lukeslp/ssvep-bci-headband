import { createChoices } from '../src/choices.js';

const input = createChoices();
const controls = [{ id: 'pause', label: 'Pause' }, { id: 'next', label: 'Next track' }];
let revision = 1;
const pending = input.begin(revision, controls);
revision += 1; // Playback advanced while the person was selecting.
console.log('Expired choice:', input.propose(pending, revision, 'next')); // null

const current = input.begin(revision, controls);
console.log('Preview:', input.propose(current, revision, 'pause'));
console.log('Duplicate:', input.propose(current, revision, 'pause')); // null
