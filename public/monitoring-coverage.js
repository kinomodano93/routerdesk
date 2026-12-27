/* Coverage describes observed sample buckets, never inferred uptime. */
function monitoringCoverage(samples, start, end, step, fields) {
  const count = Math.max(1, Math.ceil((end - start) / step));
  const buckets = Array(count).fill('missing');
  let latest = null;
  for (const p of samples || []) {
    if (!Number.isFinite(p.time) || p.time < start || p.time > end) continue;
    const index = Math.min(count - 1, Math.floor((p.time - start) / step));
    const valid = fields.every(f => Number.isFinite(p[f]));
    const state = !valid ? 'missing' : p.retained ? 'retained' : p.partial ? 'partial' : 'measured';
    const rank = {missing: 0, retained: 1, partial: 2, measured: 3};
    if (rank[state] > rank[buckets[index]]) buckets[index] = state;
    if (state === 'measured') latest = Math.max(latest ?? -Infinity, p.time);
  }
  const totals = {measured: 0, partial: 0, retained: 0, missing: 0};
  buckets.forEach(s => totals[s]++);
  return {...totals, expected: count, percent: Math.round(totals.measured / count * 100), latest, buckets};
}
