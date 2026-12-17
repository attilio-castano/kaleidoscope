// Build static reading copies from trusted book Markdown. Requires marked 17.
const {marked} = require("marked");
const {readFileSync,writeFileSync} = require("node:fs");
const {resolve} = require("node:path");
const pages=[
  ["01-lexer","Chapter 01","Lexer","part-i","02-parser"],
  ["02-parser","Chapter 02","Parser","01-lexer","03-interpreter"],
  ["free-algebra","Notes to Chapter 02","Free algebras","02-parser","03-interpreter"],
  ["03-interpreter","Chapter 03","Interpreter","02-parser","part-ii"],
  ["04-mlir","Chapter 04","MLIR","part-ii","../index"],
  ["language","Reference","Language","part-i","01-lexer"]
];
const labels=Object.fromEntries(pages.map(([slug])=>[slug,
  readFileSync(resolve(__dirname,"..",slug+".md"),"utf8").split("\n")[0].replace(/^# (\d+\. )?/,"")]));
labels["part-i"]="Building a language";
labels["part-ii"]="Part II · Building a compiler";
labels["../index"]="Chapter 5 outline · Lowering to LLVM";

// Keep the few formulas in Part I selectable, including offline. Fail on
// new notation rather than silently losing it in the web edition.
function formula(source) {
  const code = source.replace(/\s/g,"");
  const display = new Map([
    [String.raw`[\![e_1-e_2]\!]_\rho=\operatorname{round}_{64}\big([\![e_1]\!]_\rho-[\![e_2]\!]_\rho\big)`,
      "⟦e₁ − e₂⟧<sub>ρ</sub> = round<sub>64</sub>(⟦e₁⟧<sub>ρ</sub> − ⟦e₂⟧<sub>ρ</sub>)"],
    [String.raw`\operatorname{Hom}_{\mathrm{Alg}_\Sigma}(T(X),D)\cong\operatorname{Hom}_{\mathrm{Set}}(X,U(D)).`,
      "Hom<sub>Alg<sub>Σ</sub></sub>(T(X), D) ≅ Hom<sub>Set</sub>(X, U(D))."],
    [String.raw`U(T(X))\cong\operatorname{Nat}(U^X,U).`,"U(T(X)) ≅ Nat(U<sup>X</sup>, U)."],
    [String.raw`[\![e]\!]_\rho`,"⟦e⟧<sub>ρ</sub>"]
  ]);
  const out=display.get(code) ?? code.replaceAll("\\rho","ρ").replaceAll("\\star","⋆")
    .replaceAll("\\Sigma","Σ").replaceAll("\\to"," → ").replaceAll("{,}",",")
    .replace(/\^(\{5[23]\}|2)/g,(_,n)=>"<sup>"+n.replace(/[{}]/g,"")+"</sup>").replaceAll("_D","<sub>D</sub>");
  if (/[\\^_{}]/.test(out)) throw Error("Unmapped formula "+source);
  return out;
}

function render([slug,chapter,subject,previous,next]) {
  const file=resolve(__dirname,"..",slug+".md");
  const source=readFileSync(file,"utf8");
  const mojo=source.match(/\[Mojo source\]\(([^)]+)\)/)?.[1];
  const parser=slug==="02-parser";
  const interpreter=slug==="03-interpreter";
  const emitter=slug==="04-mlir";
  const part=emitter?"part-ii":"part-i";
  let md=source.split(/\n\n/).filter((p,i)=>
    i>0 && !/^\[(Next ·|Previous ·|Contents\]|Continue to the compiler)/.test(p)).join("\n\n");
  if(parser) {
    const notes=readFileSync(resolve(__dirname,"../free-algebra.md"),"utf8");
    function excerpt(from,to) {
      const a=notes.indexOf(from),b=notes.indexOf(to,a);
      if(a<0 || b<0) throw Error("Missing proof excerpt "+from);
      return notes.slice(a,b).trim();
    }
    // Keep the proof in one source, available inline and as a direct link.
    const proof=excerpt("Fix a signature","```text\n                join")+"\n\n"+
      excerpt("*Existence.*","## Can we recover");
    const yoneda=excerpt("Suppose instead","## What can we forget");
    md=md.replace(/<!-- proof -->[\s\S]*?<!-- \/proof -->/,()=>`<details class="pt-proof">
<summary>Proof and naturality</summary>

${proof}

</details>
<details class="pt-proof">
<summary>Can we recover the tree? · Yoneda</summary>

${yoneda}

[Read the mathematical notes separately](free-algebra.md)

</details>`);
  }
  const formulas=[];
  let html=marked.parse(md.replace(/(\$\$?)([^$]+?)\1/g,(_,delim,tex)=>{
    const style=delim.length===2?"equation":"math";
    return "FORMULA"+(formulas.push(`<span class="${style}">${formula(tex)}</span>`)-1)+"END";
  })).replace(/FORMULA(\d+)END/g,(_,i)=>formulas[i]);
  html=html.replace(/href="(01-lexer|02-parser|03-interpreter|04-mlir|free-algebra|language)\.md/g,'href="$1.html')
    .replaceAll('href="passage/README.md"','href="passage/index.html"');
  const scanner=slug==="01-lexer";
  if(emitter) {
    html=html.replace(/<!-- emit:([a-z]+) -->([\s\S]*?)<!-- \/emit -->/g,(_,id,fallback)=>
      `<figure hidden class="ir" id="ir-${id}"></figure>\n<div class="ir-fallback">${fallback.trim()}</div>`);
  }
  const plus=scanner||parser||interpreter;
  if(plus) {
    if(!html.includes("<!-- plus -->")) throw Error("Missing plus sign in "+slug);
    // Keep the character itself in the code so copying the source still works.
    html=html.replaceAll("fib(x-1) + fib(x-2);",
      'fib(x-1) <a class="pl-glyph" href="#plus" aria-label="Follow the plus">+</a> fib(x-2);');
    html=html.replace("<!-- plus -->",`<figure hidden id="plus" data-chapter="${Number(slug.slice(0,2))}" aria-label="Follow the plus sign in Fibonacci"></figure>`);
  }
  if(interpreter) {
    html=html.replace(/<!-- run:([a-z]+) -->([\s\S]*?)<!-- \/run -->/g,(_,id,fallback)=>
      `<figure hidden class="ev" id="ev-${id}"></figure>\n<div class="ev-fallback">${fallback.trim()}</div>`);
  }
  if (parser) {
    html=html.replace(/<!-- tree:([a-z]+) -->([\s\S]*?)<!-- \/tree -->/g,(_,id,fallback)=>
      `<figure hidden class="tree-demo" id="${id}"></figure>\n<div class="tree-fallback">${fallback.trim()}</div>`);
  }
  if (scanner) {
    const figure=readFileSync(resolve(__dirname,"lexer.html"),"utf8");
    const lines=readFileSync(resolve(__dirname,"..",mojo),"utf8").split("\n");
    const code=lines.slice(61,119).map((line,j)=>
      `<span data-line="${j+62}">${line.replaceAll("&","&amp;").replaceAll("<","&lt;")}</span>`).join("");
    const marker=/<!-- lexer-figure -->([\s\S]*?)<!-- \/lexer-figure -->/;
    if (!marker.test(html)) throw Error("Missing lexer figure in Chapter 1");
    html=html.replace(marker,(_,fallback)=>figure.replace("<!-- mojo -->",()=>code)+fallback);
  }
  const contents=[];
  html=html.replace(/<h2>(.+?)<\/h2>/g,(_,text)=>{
    const id=text==="The shape of a sum"?"study":text.replace(/<[^>]+>|&#39;/g,"").toLowerCase().replace(/[^\w -]/g,"").replaceAll(" ","-");
    contents.push(`<a href="#${id}">${text}</a>`);
    // Older copies linked directly to these scenes of the essay.
    const title=id==="study"?`<span id="sum"><span id="rotate">${text}</span></span>`:text;
    return `<h2 id="${id}">${title}</h2>`;
  });
  return `<!doctype html>
<!-- Generated from ${slug}.md by site/render.cjs -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${labels[slug]} · Kaleidoscope</title>
<link rel="icon" href="passage/mark.svg">
<link rel="stylesheet" href="site/book.css">
<link rel="stylesheet" href="site/reader.css">
${emitter?`<link rel="stylesheet" href="site/compiler.css">
<script defer src="site/scan.js"></script>
<script defer src="site/trees.js"></script>
<script defer src="site/results.js"></script>
<script defer src="site/emission.js"></script>
<script defer src="site/compiler.js"></script>
`:""}${plus?`<link rel="stylesheet" href="site/plus.css">
<script defer src="site/record.js"></script>
<script defer src="passage/sums.js"></script>
<script defer src="site/frames.js"></script>
<script defer src="site/execution.js"></script>
<script defer src="site/fibonacci.js"></script>
<script defer src="site/plus.js"></script>
`:""}${interpreter?`<link rel="stylesheet" href="site/interpreter.css">
<link rel="stylesheet" href="site/rotations.css">
<script defer src="site/interpreter.js"></script>
<script defer src="site/rotations.js"></script>
`:""}${parser?`<link rel="stylesheet" href="site/parser.css">
<script defer src="site/scan.js"></script>
<script defer src="site/trees.js"></script>
<script defer src="site/parser.js"></script>
`:""}${scanner?`<link rel="stylesheet" href="site/lexer.css">
<script defer src="site/scan.js"></script>
<script defer src="site/lexer.js"></script>
`:""}<script defer src="site/nav.js"></script>
<script defer src="site/reader.js"></script>
</head>
<body>
<header data-book="${emitter?"compiler":"part"}"></header>
<main class="wrap reading">
<aside><a class="eyebrow" href="${part}.html">Part ${emitter?"II":"I"} <i></i> ${subject}</a>
<nav aria-label="In this chapter">${contents.join("\n")}</nav>
${plus?`<a class="pl-shortcut" href="#plus"><span class="pl-mark">+</span> Follow the plus</a>
`:""}<a href="language.html">Language reference</a>${mojo?`
<a href="${mojo}">Mojo source ↗</a>`:""}
<a href="${slug}.md">Chapter source ↗</a></aside>
<article>
<div class="eyebrow"><a href="${part}.html">Building a ${emitter?"compiler":"language"}</a> <i></i> ${chapter}</div>
<h1>${labels[slug]}</h1>
${html.trimEnd()}

<nav class="turn" aria-label="Continue reading">
<a href="${previous}.html">← ${labels[previous]}</a>
<a href="${next}.html${emitter?"#part-2":""}">${labels[next]} →</a>
</nav>
</article>
</main>
<footer class="wrap"><a href="../index.html">Kaleidoscope</a><button data-contents>Book contents ↑</button></footer>
</body>
</html>
`;
}

for (const page of pages) {
  const path=resolve(__dirname,"..",page[0]+".html");
  const data=render(page);
  if (process.argv.includes("--check")) {
    if (readFileSync(path,"utf8")!==data) throw Error("Stale reading copy "+path);
  } else writeFileSync(path,data);
}
