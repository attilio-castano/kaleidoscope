// Shared by the figures and the offline arithmetic checks. No DOM dependencies.
const Sums = (() => {
  const names = "ABCDE";
  const shapes = [
    [[[0, 1], 2], 3], [[0, 1], [2, 3]], [0, [1, [2, 3]]],
    [0, [[1, 2], 3]], [[0, [1, 2]], 3]
  ];

  // Identify an addition by its gap between consecutive leaves. A rotation
  // changes the parent of a gap but never the order of the gaps.
  function tree(shape) {
    if (typeof shape === "number") return {id: "l" + shape, first: shape, last: shape};
    const left = tree(shape[0]), right = tree(shape[1]);
    return {id: "p" + left.last, first: left.first, last: right.last, left, right};
  }
  const trees = shapes.map(tree);

  function expression(t, leaves, outer = true) {
    if (!t.left) return String(leaves[t.first]);
    const s = expression(t.left, leaves, false) + " + " + expression(t.right, leaves, false);
    return outer ? s : "(" + s + ")";
  }

  function moves(i) {
    const result = [];
    function visit(t, replace) {
      if (!Array.isArray(t)) return;
      const [a, b] = t;
      function move(child, rotated) {
        const shape = replace(rotated);
        const target = shapes.findIndex(s => JSON.stringify(s) === JSON.stringify(shape));
        result.push({parent:tree(t).id, child:tree(child).id, target});
      }
      if (Array.isArray(a)) move(a, [a[0], [a[1], b]]);
      if (Array.isArray(b)) move(b, [[a, b[0]], b[1]]);
      visit(a, x => replace([x, b]));
      visit(b, x => replace([a, x]));
    }
    visit(shapes[i], x => x);
    return result;
  }

  // Positive integer samples only. Never send an exact sum through Number
  // before rounding. In particular 2^53 + 1 must survive until the tie test.
  function round(n, bits) {
    const step = 1n << BigInt(Math.max(0, n.toString(2).length - bits));
    const lo = n / step * step, hi = lo + step;
    const tie = n - lo === hi - n;
    const value = n - lo < hi - n || (tie && lo / step % 2n === 0n) ? lo : hi;
    return {lo, hi, tie, value, error: value - n};
  }

  // Each normal interval [2^e, 2^(e+1)) is a scaled copy of [1,2).
  // The index k names the same significand at every exponent.
  function grid(e, bits) {
    const count=2 ** (bits-1), start=2 ** e, gap=start/count;
    return {e, count, start, gap, at:k=>start+k*gap};
  }
  const miniature=[3,4,5].map(e=>grid(e,4));
  function doubling(k) {
    const values=miniature.map(row=>row.at(k));
    const digits="1."+k.toString(2).padStart(3,"0");
    const source=`def twice(x) x * 2; twice(twice(${values[0]}));`;
    return {digits, values, source};
  }

  // At 2^e, consecutive Float64 values are separated by 2^(e-52)
  // on the right, half that on the left. Only the small displacements
  // use Number. Adding them to x in Number would erase the missing ones.
  const powers = [50, 51, 52, 53, 54];
  function neighbourhood(e, offset) {
    const x = 1n << BigInt(e);
    const right = grid(e,53).gap, left = grid(e-1,53).gap;
    const exact = x + BigInt(offset);
    const {lo, hi, value, tie} = round(exact, 53);
    return {e, x, left, right, offset, exact, value, tie,
      lower: Number(lo - x), upper: value === exact ? offset : Number(hi - x)};
  }

  function evaluate(i, leaves, bits = 53) {
    const steps = [];
    let accumulated = 0n;
    function visit(t) {
      if (!t.left) return {value:leaves[t.first], exact:leaves[t.first]};
      const left = visit(t.left), right = visit(t.right);
      // The ruler sees the sum of the two *returned* values. Keep the
      // original leaf sum separate so an earlier loss is never counted twice.
      const a = left.value, b = right.value, sum = a + b;
      const exact = left.exact + right.exact;
      const rounded = round(sum, bits);
      accumulated += rounded.error;
      const step = {t, a, b, sum, exact, ...rounded, accumulated};
      steps.push(step);
      return step;
    }
    const {value,exact} = visit(trees[i]);
    return {steps, value, exact, error:value - exact};
  }

  function observe(x,value) {
    return x<value?7n:9n;
  }

  function sample(kind, bits = 53) {
    const m = 1n << BigInt(bits);
    if (kind === "exact") return [1n, 5n, m, m + 6n];
    if (kind === "round") return [m + 2n, 1n, 1n, 1n];
    if (kind === "lost") return [m, 1n, 1n, 1n];
    if (kind === "small") return [4n, 1n, 1n, 1n];
    throw Error("Unknown experiment");
  }

  // Record the calls in the order of the two recursive operands. Assign the
  // same gap and leaf identities used in x + fib(4), leaving space for x.
  const calls = [], events = [];
  let nextLeaf = 1;
  function fib(n) {
    const call = {n, start:events.length};
    calls.push(call);
    events.push({call, returning:false});
    if (n < 3) {
      call.shape = nextLeaf++;
      call.value = 1;
    } else {
      call.left = fib(n-1);
      call.right = fib(n-2);
      call.shape = [call.left.shape, call.right.shape];
      call.value = call.left.value + call.right.value;
    }
    call.id = tree(call.shape).id;
    call.finish = events.length;
    events.push({call, returning:true});
    return call;
  }
  const root = fib(4);
  const start = shapes.findIndex(t => JSON.stringify(t) === JSON.stringify([0, root.shape]));
  return {names, shapes, trees, expression, moves, round, evaluate, sample, observe,
    miniature, doubling, powers, neighbourhood, calls, events, start};
})();
if (typeof module !== "undefined") module.exports = Sums;
