// Flicker hints: give real on-screen controls (from the OS accessibility tree)
// a flicker code each, the way link-hint tools give them letters.
//
// Two rules drive the layout:
//   1. Never show more simultaneous codes than the decoder supports well
//      (codeCount). With more controls than codes, select a region first,
//      then a control inside it (hierarchical selection, like switch-access
//      group scanning).
//   2. Controls that sit close together get codes that are far apart in
//      frequency, because neighboring flickers leak into each other's signal.

// Split items into at most k spatial groups by recursive median cuts along
// the longer axis. Deterministic and stable, so groups do not jump around
// between refreshes of the accessibility tree.
export function spatialGroups(items, k) {
  if (items.length <= k) return items.map((it) => [it]);
  let groups = [items.slice()];
  while (groups.length < k) {
    groups.sort((a, b) => b.length - a.length);
    const g = groups.shift();
    if (g.length < 2) { groups.push(g); break; }
    const xs = g.map((it) => it.x);
    const ys = g.map((it) => it.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const key = spanX >= spanY ? 'x' : 'y';
    g.sort((a, b) => a[key] - b[key] || a.id.localeCompare(b.id));
    const mid = Math.floor(g.length / 2);
    groups.push(g.slice(0, mid), g.slice(mid));
  }
  return groups;
}

function centroid(group) {
  const x = group.reduce((s, it) => s + it.x, 0) / group.length;
  const y = group.reduce((s, it) => s + it.y, 0) / group.length;
  return { x, y };
}

// Assign codes (indices into a frequency plan sorted by frequency) so that
// the nearest spatial neighbors get the most distant frequencies. Greedy:
// place targets in order, each taking the free code that maximizes its
// minimum (code distance x proximity weight) to already-placed neighbors.
export function assignCodes(points, codeCount) {
  if (points.length > codeCount) throw new Error('more points than codes; group first');
  const order = points.map((_, i) => i);
  const assigned = new Array(points.length).fill(-1);
  const free = new Set(Array.from({ length: codeCount }, (_, i) => i));
  for (const i of order) {
    let bestCode = -1;
    let bestCost = Infinity;
    for (const c of free) {
      let cost = 0;
      for (let j = 0; j < points.length; j++) {
        if (assigned[j] < 0) continue;
        const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) + 1;
        const codeGap = Math.abs(c - assigned[j]);
        cost += 1 / (d * d) / (codeGap * codeGap);
      }
      if (cost < bestCost || (cost === bestCost && c < bestCode)) { bestCost = cost; bestCode = c; }
    }
    assigned[i] = bestCode;
    free.delete(bestCode);
  }
  return improveBySwaps(points, assigned, codeCount);
}

function pairCost(points, codes, i, j) {
  const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) + 1;
  const gap = Math.abs(codes[i] - codes[j]);
  return 1 / (d * d) / (gap * gap);
}

function costOf(points, codes, i) {
  let s = 0;
  for (let j = 0; j < points.length; j++) if (j !== i) s += pairCost(points, codes, i, j);
  return s;
}

// Greedy placement can corner itself; pairwise swaps (and moves to unused
// codes) fix most of that. Stops when no single change lowers the cost.
function improveBySwaps(points, codes, codeCount) {
  const c = codes.slice();
  for (let round = 0; round < 50; round++) {
    let improved = false;
    for (let i = 0; i < c.length; i++) {
      for (let j = i + 1; j < c.length; j++) {
        const before = costOf(points, c, i) + costOf(points, c, j);
        [c[i], c[j]] = [c[j], c[i]];
        const after = costOf(points, c, i) + costOf(points, c, j);
        if (after < before - 1e-15) improved = true;
        else [c[i], c[j]] = [c[j], c[i]];
      }
      const used = new Set(c);
      for (let code = 0; code < codeCount; code++) {
        if (used.has(code)) continue;
        const old = c[i];
        const before = costOf(points, c, i);
        c[i] = code;
        if (costOf(points, c, i) < before - 1e-15) { improved = true; used.delete(old); used.add(code); }
        else c[i] = old;
      }
    }
    if (!improved) break;
  }
  return c;
}

// Build the first screen of hints for a set of controls.
// Returns { stage: 'direct' | 'group', hints: [{ code, members, x, y }] }.
export function planHints(controls, codeCount) {
  if (controls.length <= codeCount) {
    const codes = assignCodes(controls, codeCount);
    return {
      stage: 'direct',
      hints: controls.map((c, i) => ({ code: codes[i], members: [c], x: c.x, y: c.y })),
    };
  }
  const groups = spatialGroups(controls, codeCount);
  const centers = groups.map(centroid);
  const codes = assignCodes(centers, codeCount);
  return {
    stage: 'group',
    hints: groups.map((g, i) => ({ code: codes[i], members: g, ...centers[i] })),
  };
}

// Selections needed to reach any one of n controls with k codes per screen.
export function selectionsNeeded(n, k) {
  return n <= 1 ? 0 : Math.ceil(Math.log(n) / Math.log(k));
}
