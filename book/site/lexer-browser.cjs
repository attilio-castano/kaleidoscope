// Local, network-disabled walkthrough of Chapter 1.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {resolve}=require("node:path");
const file=pathToFileURL(resolve(__dirname,"../01-lexer.html")).href;

async function check(browser,width,height,reduced) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:reduced,
    reducedMotion:reduced?"reduce":"no-preference",offline:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url()));
  page.setDefaultTimeout(6000);
  const el=id=>page.locator("#lx-"+id);
  const click=id=>reduced?el(id).tap():el(id).click();
  const text=id=>el(id).innerText();
  const tokens=el("tokens").locator("button:visible");
  const jump=key=>el("time").press(key);
  const checkBounds=async()=>{
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  };
  await page.goto(file);
  await checkBounds();
  assert(await el("scroll").evaluate(s=>s.scrollWidth<=s.clientWidth));
  if(reduced) {
    assert.equal(await el("time").inputValue(),"0");
    for(let i=0;i<4;i++) await jump("ArrowRight");
  }
  await el("choice").waitFor({state:"visible"});
  assert.equal(await text("counter"),"3 / 8");
  assert.equal(await tokens.count(),0);
  assert.equal(await text("main"),"Does ( belong to fib?");
  await click("yes");
  await tokens.first().waitFor();
  assert.match(await text("note"),/too many/);
  assert.equal(await text("counter"),"3 / 8");
  await click("prev");
  await click("no");
  await tokens.first().waitFor();
  assert.match(await text("note"),/Exactly/);
  assert.equal(await tokens.first().getAttribute("aria-label"),"name fib [0, 3)");
  await click("next");
  assert.equal(await text("counter"),"4 / 8");
  await click("play");
  if (!reduced) {
    await page.locator('#lx-play[aria-label="Replay"]').waitFor({timeout:12000});
  } else {
    await click("play");
    await jump("End");
  }
  assert.deepEqual(await tokens.evaluateAll(elements=>elements.map(b=>b.getAttribute("aria-label"))),
    ["name fib [0, 3)","symbol ( [3, 4)","name x [4, 5)","symbol - [5, 6)",
      "number 1 [6, 7)","symbol ) [7, 8)","end [8, 8)"]);
  await tokens.first().click();
  assert.match(await text("note"),/view into the original source/);
  await el("mojo").locator("summary").click();
  const active=el("mojo").locator("[aria-current=step]:visible");
  assert.equal(await el("mojo").locator("[data-line]:visible").count(),8);
  assert.match(await active.innerText(),/Kind.end/);
  await click("reset");
  assert.equal(await tokens.count(),0);
  assert.match(await active.innerText(),/var i = 0/);
  if(!reduced) {
    const scrub=async value=>{
      await el("time").evaluate((input,n)=>{
        input.value=n;
        input.dispatchEvent(new Event("input",{bubbles:true}));
      },value);
      return el("stage").innerHTML();
    };
    const middle=await scrub(2.5);
    assert.notEqual(middle,await scrub(2));
    assert.notEqual(middle,await scrub(3));
    assert.equal(middle,await scrub(2.5));
    await scrub(4);
    await click("play");
    await tokens.first().waitFor();
    await click("play");
  }
  await click("edit");
  for (const [source,pattern,count] of [["if if2",/end/,3],["1.2.3;",/Byte 3 · second decimal point/,0],
    ["",/end/,1],["<",/end/,2],["a # π",/end/,2],["xπ",/Byte 1 · expected an ASCII token/,1],
    ["x".repeat(48),/end/,2]]) {
    await el("code").fill(source);
    await jump("End");
    assert.match(await text("main"),pattern);
    assert.equal(await tokens.count(),count);
    if(source==="if if2") assert.deepEqual(await tokens.allTextContents(),["keyword","name","end"]);
    if(source==="a # π") assert.equal(await text("counter"),"6 / 6");
    if(source==="1.2.3;") assert.match(await active.innerText(),/second decimal point/);
    await checkBounds();
  }
  await el("editor").getByText("fib(x-1)",{exact:true}).click();
  await page.locator("header [data-contents]").click();
  assert.equal(await el("play").getAttribute("aria-label"),"Play");
  await page.keyboard.press("Escape");
  await el("code").fill("z");
  await el("editor").locator("button:not([type])").click();
  await el("editor").getByText("if if2",{exact:true}).click();
  await click("reset");
  assert.equal(await el("time").inputValue(),"0");
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(`${width} × ${height} passed`);
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    for(const args of [[1400,900,false],[390,844,true],[320,640,true]]) await check(browser,...args);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
