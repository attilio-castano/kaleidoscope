// node book/passage/check.cjs emits the arithmetic for the independent replay.
const assert = require("node:assert/strict");
const {shapes, trees, moves, sample, evaluate, events, start, expression,
  round, miniature, doubling, powers, neighbourhood} = require("./sums.js");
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
      const returned=new Map(leaves.map((v,j)=>["l"+j,v]));
      let running=0n;
      for (const s of steps) {
        assert.equal(s.a,returned.get(s.t.left.id));
        assert.equal(s.b,returned.get(s.t.right.id));
        assert.equal(s.exact,leaves.slice(s.t.first,s.t.last+1).reduce((a,b)=>a+b));
        running+=s.value-s.sum;
        assert.equal(s.accumulated,running);
        returned.set(s.t.id,s.value);
      }
      assert.equal(steps.at(-1).accumulated,error);
      assert.equal(steps.reduce((n, s) => n + s.error, 0n), error);
      return {source:expression(tree, leaves) + ";", value, error,
        steps:steps.map(s => [s.a,s.b,s.sum,s.value,s.error])};
    });
    data.push({p, kind, leaves, results});
  }
}
// A loses one three times. D rounds up only at the root. E first
// preserves two ones, then adds them to x in one exact step.
const large=sample("lost"), x=large[0];
const trace=i=>evaluate(i,large).steps;
assert.deepEqual(trace(0).map(s=>s.sum),[x+1n,x+1n,x+1n]);
assert.deepEqual(trace(0).map(s=>s.accumulated),[-1n,-2n,-3n]);
assert.deepEqual(trace(3).map(s=>s.error),[0n,0n,1n]);
assert.deepEqual(trace(4).map(s=>s.value),[2n,x+2n,x+4n]);
const orbits=Array.from({length:8},(_,k)=>doubling(k));
for (const [r,row] of miniature.entries()) {
  assert.equal(row.count,8);
  assert.equal(row.at(row.count),2*row.start);
  const points=orbits.map(o=>o.values[r]);
  const representable=[];
  for (let n=row.start;n<2*row.start;n++) {
    if (round(BigInt(n),4).value===BigInt(n)) representable.push(n);
  }
  assert.deepEqual(points,representable);
  for (const [k,n] of points.entries()) {
    assert.equal(n,orbits[k].values[0]*2**r);
    assert.equal(n,parseInt(orbits[k].digits.replace(".",""),2)*2**r);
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
console.log(JSON.stringify({shapes, data, probes, orbits}, (_, x) => typeof x === "bigint" ? String(x) : x));
