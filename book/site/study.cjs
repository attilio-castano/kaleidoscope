// The same eight scenes appear in the chapter and the portable essay.
// Keep the essay's scrolling layout, but give it the book's masthead.
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const read=name=>readFileSync(resolve(__dirname,"../passage",name),"utf8");

function figures() {
  const part=read("index.html").match(/<main>([\s\S]*?<\/dialog>)/)[1];
  return `<div id="study" role="region" aria-label="The shape of a sum">
<noscript>The text continues below. Enable JavaScript to run these figures.</noscript>
<div class="spread">${part
    .replace("</main>","</div>")
    .replace("<article>",'<div class="scenes">').replace("</article>","</div>")
    .replace('<button id="reset"',`<button id="source">Source</button>
      <button id="contents" aria-label="Scenes and motion settings">Scenes</button>
      <button id="reset"`)
    .replace(/<div class="intro">[\s\S]*?<pre id="code"/,`<div class="intro">
        <div class="kicker">Chapter 03 <span></span> The interpreter</div>
        <h2 class="study-title">The shape <br>of a <em>sum</em></h2>
        <p>Five calls. Three ones. Where does a pentagon enter the picture?</p>
      </div>
      <div class="body">
        <p>Here are those five calls again. Watch for the two returns that reach the plus sign at #12. Which comes first?</p>
        <pre id="code"`)
    .replace("<strong>+</strong>",'<a class="pl-glyph" href="#plus" aria-label="Trace this plus back through the chapters">+</a>')
    .replace(/<!-- book-only -->[\s\S]*?<!-- \/book-only -->/,`<a class="next" href="#keep-the-interpreter">Return to the interpreter</a>`)
    .replace("Back to the beginning","Back to the five calls")}
</div>`;
}

function stylesheet() {
  // Nest the sheet locally so e.g. its captions don't restyle earlier
  // diagrams. The sticky header height is inherited from the chapter.
  return `<style>
#study {
${read("paper.css").replace(/\bmain\b/g,".spread").replace(/\barticle\b/g,".scenes")
    .replace(/\bh1\b/g,".study-title").replaceAll(":root","&").replace(/ --head:[^;}]+;?/g,"").trim()}
}
</style>`;
}

module.exports={figures,stylesheet};
