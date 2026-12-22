import { minimise, trial } from './minimum.js';

export function framesFor(result, custom) {
  const { task, before, after } = result;
  const frames = [{ keys: before.keys, caption: 'Start with all fields. Compare the expected and selected results below.' }];
  let keys = before.keys;
  for (const field of before.keys) {
    if (after.keys.includes(field)) continue;
    keys = keys.filter(k => k !== field);
    const pass = trial(task, keys, custom).pass;
    frames.push({ keys, caption: 'Withhold ' + field.replaceAll('_',' ') + '. ' +
      (pass ? 'All results still match.' : 'This intermediate selection changes a result.') });
  }
  frames.push({ keys: after.keys, caption: 'Finished with ' + keys.length + ' of ' + before.keys.length +
    ' fields. Every example matches. No smaller set passed.' });
  return frames;
}

export function scoreGuess(task, keys, custom) {
  const answer = minimise(task, custom);
  const extra = keys.length - answer.after.keys.length;
  if (!trial(task, keys, custom).pass) return 'Some results changed. Restore a field and try again.';
  return extra ? 'All match. Try removing ' + extra + (extra === 1 ? ' more field.' : ' more fields.') :
    'Minimum matched! You kept every result with the fewest fields.';
}
