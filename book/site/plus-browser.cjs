// Follow the same sign across file:// navigations. The trace is also
// accessible without trying to tap a small addition in the radial tree.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const {trace}=require("./execution.js");
const {fibonacciMap}=require("./fibonacci.js");
const root=pathToFileURL(resolve(__dirname,"../../index.html")).href;
const {calls}=trace(10);
const {additions}=fibonacciMap({root:calls[0]});

async function read(browser,width,height,touch) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,offline:true,
    reducedMotion:touch?"reduce":"no-preference"});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url()));
  const get=s=>page.locator(s);
  const pick=s=>touch?get(s).tap():get(s).click();
  const time=get(".pl-controls input");
  const scene=async n=>{
    await page.waitForFunction(n=>document.querySelector(".pl-controls input")?.value===String(n)&&
      document.querySelector(".pl-play").title!=="Pause",n);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    assert.equal(await get(`[data-step="${n}"]`).getAttribute("aria-pressed"),"true");
  };
  await page.goto(root);
  await pick(".program a");
  await page.waitForURL("**/part-i.html#plus");
  await get("#nodes.adding").waitFor();
  assert.equal(await get("#nodes.adding .sum-mark:visible").count(),54);
  await pick('.hint a[href="01-lexer.html#plus"]');
  await scene(1);
  assert.match(await get("#plus figcaption b").innerText(),/\[65, 66\)/);
  assert.equal(await get(".language-text:has(.pl-glyph)").first().textContent().then(t=>t.indexOf("+")),65);
  await time.press("Home");
  await scene(0);
  await time.press("ArrowRight");
  await pick(".pl-next");
  await scene(2);
  assert.match(await get("#plus figcaption b").innerText(),/#12 = #7 \+ #11/);
  await pick(".pl-next");
  await scene(3);
  assert.equal(await get("#plus [data-rank]").count(),54);
  await pick('#plus [data-rank="53"]');
  assert.match(await get("#plus figcaption b").innerText(),/34 \+ 21 = 55/);
  const bar=get(".pl-inset input");
  await bar.press("Home");
  // Identical operands may belong to different calls.
  for(const [i,a] of additions.entries()) {
    if(i)await bar.press("ArrowRight");
    assert.equal(await get("#plus figcaption b").innerText(),`fib(${a.n}) · ${a.left} + ${a.right} = ${a.value}`);
    assert((await get("#plus figcaption small").innerText()).includes(`Call ${a.id+1} reaches`));
    assert.equal(await get(".pl-trace").getAttribute("href"),`03-interpreter.html?addition=${i+1}#ev-calls`);
  }
  await bar.press("Home");
  await pick(".pl-trace");
  await page.waitForURL("**/03-interpreter.html?addition=1#ev-calls");
  assert.equal(await get("#ev-calls .ev-player input").inputValue(),String(calls[additions[0].id].finish));
  assert.match(await get("#ev-calls figcaption b").innerText(),/fib\(3\) returns 2/);
  await pick(".language-text .pl-glyph");
  await page.waitForURL("**/03-interpreter.html?addition=1#plus");
  await scene(3);
  await time.press("ArrowRight");
  await scene(4);
  assert.equal(await get(".pl-paper text").filter({hasText:/^fib\(/}).count(),5);
  await time.press("End");
  await scene(5);
  assert.match(await get("#plus figcaption b").innerText(),/\(1 \+ 1\) \+ 1/);
  await pick(".pl-next");
  await page.waitForFunction(()=>document.querySelector("#figNo").textContent==="02");
  await pick("#to");
  await page.waitForFunction(()=>document.querySelector("#time").value==="200");
  assert.equal(await get("#vertices text").filter({hasText:"#12"}).count(),2);
  assert.equal(await get("#vertices text").filter({hasText:"new"}).count(),1);
  await pick('.coda a[href="../index.html#plus"]');
  await page.waitForURL(root+"#plus");
  assert.match(await get("#description").innerText(),/Byte 65 → #12 → 54 additions/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`${width} × ${height} · cover to source, 54 additions, unfolding and return passed`);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    await read(browser,1366,900,false);
    await read(browser,390,844,true);
    await read(browser,320,640,true);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
