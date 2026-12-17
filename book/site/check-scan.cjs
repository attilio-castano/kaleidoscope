// Compare the offline model with the actual Chapter 1 client.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const trace=require("./scan.js");
const root=resolve(__dirname,"../..");
const client=resolve(root,"build/book-tokens");
const source=readFileSync(resolve(root,"src/kaleidoscope/syntax/lexer.mojo"),"utf8").split("\n");
const lines={85:"var i = 0",89:"i += 1",93:"i += 1",99:"i += 1",101:"i += 1",
  100:"while i < len(data) and (_letter",116:"tokens.append(Token(kind",118:"tokens.append(Token(Kind.end()",
  69:"raise Diagnostic(i",73:"i += 1",75:"raise Diagnostic(start",108:"raise Diagnostic(i",
  109:"i += 1",112:"raise Diagnostic("};
for (const [n,prefix] of Object.entries(lines)) assert(source[n-1].trim().startsWith(prefix),n);

const example=trace("fib(x-1)");
assert.deepEqual(example.steps.slice(3,7).map(s=>[s.action,s.i,s.count]),
  [["letter",3,0],["boundary",3,0],["emit",3,1],["symbol",4,1]]);
assert.equal(trace("1.2.3;").tokens.length,0);
assert.equal(trace("# π\nx").tokens[0].start,5);
const samples=new Set(["","fib(x-1)","if if2 _if if_then","x_3 def then else Def",
  ".5 0.5 00.50","01.20 .5 4. 2x 1e3","1.2.3;","# π\n\t1.2.3;\r\n","xπ","😀",
  "x + # fib","@","'","1 + 2 * 3","\t# π\r\n+-*/<(),;# no newline","fibonacci(10);",
  "def fib(x) if x < 3 then 1 else fib(x-1) + fib(x-2); fib(10);"]);
for (const a of ["if","_","2","5.","(","# π"," ", "."]) {
  for (const b of ["","3","x",".","_","(",")","#","π","@","  "]) samples.add(a+b);
}
for (const input of samples) {
  const {tokens,steps,cells,length,slice}=trace(input);
  let prev=0;
  assert.equal(cells.map(c=>slice(c.start,c.end)).join(""),input);
  for (const step of steps) {
    assert(step.i>=prev && step.i<=length);
    assert(lines[step.line]);
    prev=step.i;
  }
  const last=steps.at(-1);
  const output=execFileSync(client,[input],{encoding:"utf8"});
  if (last.action==="error") {
    const line=slice(0,last.at).split("\n").length;
    assert.equal(output.split("\n")[0],`line ${line}, byte ${last.at}: ${last.message}`,input);
  } else {
    assert.deepEqual(tokens.at(-1),{kind:"end",start:length,end:length});
    const expected=tokens.map(t=>`[${t.start}, ${t.end}) ${t.kind}`+
      (t.kind==="end"?"":` '${slice(t.start,t.end)}'`)+"\n").join("");
    assert.equal(output,expected,input);
  }
}
console.log(samples.size+" inputs match the Mojo lexer, including token spans and diagnostic offsets.");
