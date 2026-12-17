const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const {existsSync}=require("node:fs");
const {fileURLToPath}=require("node:url");
const root=resolve(__dirname,"../..");
const file=path=>pathToFileURL(resolve(root,path)).href;
async function walkthrough(browser,width,height,reduced) {
  const page=await browser.newPage({viewport:{width,height}, reducedMotion:reduced?"reduce":"no-preference",hasTouch:reduced});
  page.setDefaultTimeout(5000);
  const failures=[];
  page.on("pageerror",e=>failures.push(e.message));
  page.on("requestfailed",r=>failures.push(r.url()));
  await page.route("**/*",r=>r.request().url().startsWith("file:")?r.continue():r.abort());
  async function check(path) {
    await page.waitForURL(file(path));
    const bounds=await page.evaluate(()=>[document.body.scrollWidth,innerWidth]);
    assert(bounds[0]<=bounds[1],path+" overflows at "+width);
    const urls=await page.locator("a[href]").evaluateAll(list=>list.map(el=>el.getAttribute("href")));
    for (const href of urls) {
      const target=new URL(href,page.url());
      if(target.protocol==="file:") assert(existsSync(fileURLToPath(target)),target.href);
    }
  }
  const pick=s=>reduced?page.locator(s).tap():page.locator(s).click();
  const text=s=>page.locator(s).innerText();
  await page.goto(file("index.html"));
  await check("index.html");
  await pick("#follow");
  await pick("#follow");
  await pick('[data-stop="1"]');
  assert.match(await text("#description"),/31 tokens/);
  await pick("#next");
  assert.match(await text("#description"),/The \+ joins two calls/);
  assert.equal(await text(".program .lit"),"+");
  await pick('[data-stop="5"]');
  assert.match(await text("#description"),/55/);
  await pick('#journey a[href="#part-2"]');
  await page.waitForSelector("#part-2[open]");
  await pick("header [data-contents]");
  await pick('#book-menu a[href$="#part-4"]');
  await page.waitForSelector("#part-4[open]");
  await pick("#part-4 summary");
  await pick("header [data-contents]");
  await pick('#book-menu a[href$="#part-4"]');
  await page.waitForSelector("#part-4[open]");
  await pick("a.button");
  await check("book/part-i.html");
  const count=()=>page.locator("#nodes g:not(.muted)").count();
  assert.equal(await count(),109);
  await pick('[data-site="left"]');
  assert.equal(await count(),54);
  await pick('[data-site="entry"]');
  assert.equal(await count(),1);
  await pick('[data-site="def"]');
  assert.equal(await count(),109);
  await pick("#reset");
  const slider=page.locator("#input");
  await slider.focus();
  await page.keyboard.press("Home");
  for(let n=1;n<=10;n++) {
    const expected=[1,1,2,3,5,8,13,21,34,55][n-1];
    assert.equal(await count(),2*expected-1);
    assert.equal(await page.locator("#nodes .base").count(),expected);
    assert.equal(await text("#literal"),String(n));
    if(n<10) await page.keyboard.press("ArrowRight");
  }
  await page.locator('[data-call="0"]').focus();
  await page.keyboard.press("ArrowRight");
  assert.match(await text("#observation"),/Call 2 of 109/);
  await pick("#play");
  await pick("header [data-contents]");
  assert.equal(await page.locator("#play").getAttribute("aria-label"),"Play the calls");
  await page.keyboard.press("Escape");
  await pick("#reset");
  await pick('[data-site="add"]');
  assert.equal(await count(),54);
  await pick("a.button");
  for (const pageName of ["01-lexer","02-parser","03-interpreter"]) {
    await check("book/"+pageName+".html");
    assert(await page.locator("article h2").count());
    if(pageName==="02-parser") {
      await pick(".pt-proof:last-of-type summary");
      await pick('.pt-proof a[href="free-algebra.html"]');
      await check("book/free-algebra.html");
      await pick(".turn a:first-child");
      await check("book/02-parser.html");
    }
    await pick(".turn a:last-child");
  }
  await check("book/part-ii.html");
  await pick("a.button");
  await check("book/04-mlir.html");
  await pick(".turn a:last-child");
  await page.waitForSelector("#part-2[open]");
  await pick('#part-2 a[href$="/book/part-ii.html"]');
  await check("book/part-ii.html");
  await page.goto(file("book/part-i.html"));
  await pick(".first-tree");
  await page.waitForURL(file("book/03-interpreter.html")+"#study");
  assert.equal(await page.locator(".rot-vertex").count(),1);
  assert.equal(await page.locator(".rot-side").count(),0);
  assert.equal(await page.locator("main.reading article").count(),1);
  await pick('a[href="passage/index.html#paths"]');
  await page.waitForURL(file("book/passage/index.html")+"#paths");
  await page.waitForFunction(()=>document.querySelector("#figNo").textContent==="07");
  await pick('.afterword a[href$="#what-can-the-program-observe"]');
  await page.waitForURL(file("book/03-interpreter.html")+"#what-can-the-program-observe");
  await pick('a[href="passage/index.html"]');
  await check("book/passage/index.html");
  await pick("header [data-contents]");
  await pick('#book-menu a[href$="/book/language.html"]');
  await check("book/language.html");
  await pick(".wordmark");
  await check("index.html");
  await page.close();
  assert.deepEqual(failures,[]);
  console.log(width+" × "+height+" passed");
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    for (const args of [[1380,860,false],[390,844,true],[320,640,true]]) await walkthrough(browser,...args);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
