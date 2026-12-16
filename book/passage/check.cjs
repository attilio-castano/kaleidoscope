// node book/passage/check.cjs emits the arithmetic for the independent replay.
const assert = require("node:assert/strict");
const {shapes, trees, moves, sample, evaluate, events, start, expression,
  powers, neighbourhood} = require("./sums.js");
assert.equal(start, 3);
assert.deepEqual(events.map(({call, returning}) => returning ? -call.value : call.n),
  [4, 3, 2, -1, 1, -1, -2, 2, -1, -3]);
for (let i = 0; i < 5; i++) {
  assert.deepEqual(moves(i).map(m => m.target).sort(), [(i+4)%5, (i+1)%5].sort());
  for (const m of moves(i)) {
    assert(moves(m.target).some(n =>
      n.child === m.parent && n.parent === m.child && n.target === i));
  }
}
const data = [];
for (let p = 4; p <= 53; p++) {
  for (const kind of ["small", "lost", "round", "exact"]) {
    const leaves = sample(kind, p);
    const results = trees.map((tree, i) => {
      const {steps, error, value} = evaluate(i, leaves, p);
      assert.equal(steps.reduce((n, s) => n + s.error, 0n), error);
      return {source:expression(tree, leaves) + ";", value, error,
        steps:steps.map(s => [s.a,s.b,s.sum,s.value,s.error])};
    });
    data.push({p, kind, leaves, results});
  }
}
const probes = [];
for (const e of powers) {
  for (let d=-4; d<=4; d++) {
    const n = neighbourhood(e, d);
    assert.equal(n.exact, n.x + BigInt(d));
    const gap = d < 0 ? n.left : n.right;
    assert.equal(n.value === n.exact, d % gap === 0);
    if (n.value !== n.exact) {
      assert(n.lower < d && d < n.upper);
      assert.equal(n.upper - n.lower, gap);
      assert.equal(n.tie, 2*d === n.lower + n.upper);
    }
    probes.push(n);
  }
}
console.log(JSON.stringify({shapes, data, probes}, (_, x) => typeof x === "bigint" ? String(x) : x));
