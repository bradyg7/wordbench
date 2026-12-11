export const WOBBLE = 0.1;
export const MS_FLOOR = 50;
export const MB_FLOOR = 3;
export const NUMBERS = ['app_private_mb', 'app_ws_mb', 'window_private_mb', 'window_ws_mb', 'ms'];

export function compare(record, run, { wobble = WOBBLE, msFloor = MS_FLOOR, mbFloor = MB_FLOOR } = {}) {
  const over = [], under = [], unrecorded = [];
  for (const [step, now] of Object.entries(run)) {
    const was = record[step];
    if (!was) { unrecorded.push(step); continue; }
    for (const key of NUMBERS) {
      if (typeof was[key] !== 'number' || typeof now[key] !== 'number') continue;
      const floor = key === 'ms' ? msFloor : mbFloor;
      const room = Math.max(was[key] * wobble, floor);
      const hit = { step, key, record: was[key], now: now[key], percent: was[key] ? Math.round(((now[key] - was[key]) / was[key]) * 100) : 0 };
      if (now[key] > was[key] + room) over.push(hit);
      else if (now[key] < was[key] - room) under.push(hit);
    }
  }
  return { ok: !over.length && !unrecorded.length, over, under, unrecorded };
}

export function report({ over, under, unrecorded }) {
  const line = h => `  ${h.step} ${h.key}: ${h.record} -> ${h.now} (${h.percent > 0 ? '+' : ''}${h.percent}%)`;
  const out = [];
  if (over.length) out.push(`More than 10% over the record:`, ...over.map(line));
  if (unrecorded.length) out.push(`No record for: ${unrecorded.join(', ')} (run with --write once the numbers are meant)`);
  if (under.length) out.push(`More than 10% under the record: lower the record (run with --write).`, ...under.map(line));
  if (!out.length) out.push('Every step is within 10% of its record.');
  return out.join('\n');
}

const middle = numbers => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

export function medianRuns(runs) {
  const out = {};
  for (const name of new Set(runs.flatMap(r => Object.keys(r)))) {
    const have = runs.map(r => r[name]).filter(Boolean);
    out[name] = Object.fromEntries(NUMBERS.filter(key => have.every(h => typeof h[key] === 'number')).map(key => [key, middle(have.map(h => h[key]))]));
  }
  return out;
}

export function mergeRecord(record, run, raised) {
  const steps = { ...record };
  const refused = [];
  for (const [step, now] of Object.entries(run)) {
    const was = record[step];
    if (!was) { steps[step] = now; continue; }
    const next = { ...was };
    let held = false;
    for (const [key, value] of Object.entries(now)) {
      if (typeof was[key] === 'number' && value > was[key] && !raised.includes(step)) held = true;
      else next[key] = value;
    }
    if (held) refused.push(step);
    steps[step] = next;
  }
  return { steps: refused.length ? { ...record } : steps, refused };
}
