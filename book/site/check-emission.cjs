// Compare the editable desk with the real emitter and interpreter.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {compile,run}=require("./emission.js");
const client=(name,source)=>execFileSync(resolve(__dirname,"../../build/"+name),[source],{encoding:"utf8"}).trim();
const chapter=readFileSync(resolve(__dirname,"../04-mlir.md"),"utf8");
for(const source of ["def advance(x) x + (1 + 1);","def square(x) x * x;"]) {
  assert(chapter.includes(client("emit",source)));
}
const programs=["x * x + 1","x * (x + 1)","x","1","x + (1 + 1)","(x + 1) + 1",
  "x + 0.1","x - 1 - 2","x * x + 2 * x + 1","x / 0","x < 3","x / x < 4",
  "1 < x < 1","(x < 2) + 1","x / (0 - 1)","(1. + .25) * x","x / 3",
  "x + 9007199254740993","x + 999999","x + 1000000","x + 0.000000001"];
let count=0;
for(const body of programs) {
  const p=compile(body);
  const definition=`def f(x) ${body};`;
  assert.equal(p.moduleText,client("emit",definition));
  for(const x of [-5,0,1,2,3,10,2**53]) {
    const source=definition+` f(${x<0?"0":""}${x});`;
    const value=client("kaleidoscope",source);
    assert(!Number.isNaN(Number(value))||/^[+-]?(inf|nan)$/i.test(value),value);
    const expected=Number(value.replace(/inf$/i,"Infinity"));
    assert.equal(run(p,x).get(p.result),expected,source);
    count++;
  }
}
for(const s of ["","x + ","x % x","y","x; y","1.0.2","x + f(1)","x #","x then","if x then 1 else 0","(x"])assert.throws(()=>compile(s));
console.log(programs.length+" MLIR modules match byte for byte. "+count+" desk values match the interpreter.");
