const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {resolve}=require("node:path");
const {trace,advance}=require("./execution.js");
const {fibonacciMap}=require("./fibonacci.js");
const sums=require("../passage/sums.js");
const fib="def fib(x) if x < 3 then 1 else fib(x-1)+fib(x-2); ";
let checked=0;
function run(s) {
  checked++;
  return execFileSync(resolve(__dirname,"../../build/kaleidoscope"),[s],{encoding:"utf8"}).trim();
}
for(let n=1;n<=10;n++) {
  const {root,steps,calls,leaves}=trace(n);
  const {points,additions}=fibonacciMap({root});
  assert.deepEqual(points.map(p=>p.id),calls.map(c=>c.id));
  assert.equal(additions.length,leaves-1);
  assert.deepEqual(additions.map(a=>a.id),steps.filter(s=>s.id===13&&!s.enter&&s.call.children.length).map(s=>s.call.id));
  for(const a of additions) assert.equal(a.left+a.right,a.value);
  assert.equal(root.value,Number(run(fib+"fib("+n+");")));
  assert.equal(calls.length,2*leaves-1);
  assert.equal(leaves,root.value);
  for(const c of calls) {
    assert.equal(steps[c.start].call,c);
    assert.equal(steps[c.finish].value,c.value);
    const events=steps.filter(s=>s.call===c);
    assert.deepEqual(events.map(s=>s.id),c.n<3?[13,2,13]:[13,2,6,7,10,11,13]);
    if(c.children.length) {
      const [a,b]=c.children;
      assert.equal(a.n,c.n-1);
      assert.equal(b.n,c.n-2);
      assert.equal(steps[a.finish+1].value,a.value);
      assert.equal(steps[b.finish+1].value,b.value);
      assert.equal(steps[a.finish+2].value,c.n-2);
      assert.equal(c.value,a.value+b.value);
    }
  }
  // The five calls inside the starting tree are the same five invocations.
  if(n===4) assert.deepEqual(steps.filter(s=>s.id===13).map(s=>[s.call.n,s.value]),
    sums.events.map(e=>[e.call.n,e.returning?e.call.value:undefined]));
}
for(let x=0;x<=12;x++) for(let y=0;y<=12;y++)
  assert.equal(Number(run(`def difference(x y) x-y; difference(${x},${y});`)),x-y);
assert.equal(Number(run("def forever(x) forever(x); if 1 then 7 else forever(0);")),7);
assert.match(run("if 1 then 7 else missing(0);"),/byte 17: undefined function 'missing'/);
for(const x of [4n,2n**52n,2n**53n,2n**53n+2n]) for(const group of [true,false]) {
  const r=advance(x,group);
  const expr=group?"x + fib(3)":"(x + 1) + 1";
  assert.equal(Number(run(fib+`def advance(x) if x < ${expr} then 7 else 9; advance(${x});`)),r.branch);
  for(const op of [r.first,r.last]) assert.equal(BigInt(Number(run(`${op.a} + ${op.b};`))),op.value);
}
for(const kind of ["small","lost","round"]) {
  const inputs=sums.sample(kind);
  const answers=sums.trees.map((tree,i)=>{
    const program=`if ${inputs[0]} < ${sums.expression(tree,inputs)} then 7 else 9;`;
    const answer=sums.observe(inputs[0],sums.evaluate(i,inputs).value);
    assert.equal(Number(answer),Number(run(program)));
    return answer;
  });
  assert.deepEqual(answers,[kind==="lost"?9n:7n,7n,7n,7n,7n]);
}
// Hold the leaves fixed while changing only the comparison.
const leaves=sums.sample("lost");
const values=sums.trees.map((_,i)=>sums.evaluate(i,leaves).value);
assert.deepEqual(values.map(v=>v-leaves[0]),[0n,2n,4n,4n,4n]);
for(const t of new Set(values)) {
  sums.trees.forEach((tree,i)=>{
    const expr=sums.expression(tree,leaves);
    assert.equal(Number(run(`if ${t} < ${expr} then 7 else 9;`)),Number(sums.observe(t,values[i])));
  });
}
console.log(checked+" interpreter runs agree with Chapter 3. The fib(4) call order matches the sum passage.");
