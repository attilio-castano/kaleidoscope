// Compare just the small-integer arithmetic fragment used in the chapter.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {resolve}=require("node:path");
const {parse,read,square,row}=require("./trees.js");
const run=(client,source)=>execFileSync(resolve(__dirname,"../../build/"+client),[source],{encoding:"utf8"}).trim();

const cases=new Set(["x*x+1","x*(x+1)","8-3-2","8-(3-2)","1+2*3","(1+2)*3","1+(2*3)","((1+2*3))"]);
for(const first of ["+","-","*","/","<"]) for(const second of ["+","-","*","/","<"]) {
  cases.add(`6 ${first} 2 ${second} 3`);
  cases.add(`(6 ${first} 2) ${second} 3`);
  cases.add(`6 ${first} (2 ${second} 3)`);
}
let runs=0;
for(const source of cases) {
  const t=parse(source);
  const rows=t.nodes.map(n=>`#${n.id} = ${row(n)}`);
  assert.equal(run("book-tree",source+";"),rows.join("\n")+"\nresult = #"+t.root);
  assert.equal(run("book-read",source+";"),read(t,"print")+"\noperations: "+read(t,"count"));
  assert.deepEqual(t.steps.filter(s=>s.action==="append").map(s=>s.id),t.nodes.map(n=>n.id));
  for(const n of t.nodes) assert(n.children.every(id=>id<n.id));
  for(let x=0;x<=(source.includes("x")?5:0);x++) {
    const actual=run("kaleidoscope",source.includes("x")?`def f(x) ${source}; f(${x});`:source+";");
    assert.equal(read(t,"evaluate",x),Number(actual),source);
    runs++;
    for(const n of t.nodes.filter(n=>n.children.length)) {
      for(const mode of ["evaluate","count","print","rebuild"]) {
        assert(square(t,n.id,mode,x).agrees);
        assert(!square(t,n.id,mode,x,true).agrees);
      }
    }
  }
}
assert.deepEqual(parse("1+2*3").steps.filter(s=>s.action==="enter").map(s=>s.stack.at(-1)),[1,3,4]);
assert(parse("8-3-2").steps.some(s=>s.action==="stop" && s.power===2 && s.stack.at(-1)===3));
assert.equal(read(parse("8-3-2"),"evaluate"),3);
assert.equal(read(parse("8-3-2",0),"evaluate"),7);
assert.throws(()=>parse("x * ;"),/expected an expression after '\*'/);
assert.match(run("book-tree","def square(x) x * ;"),/byte 18: expected an expression after '\*'/);
console.log(`${cases.size} Mojo trees and paired readings, ${runs} interpreter results, four interpretations at every internal node.`);
