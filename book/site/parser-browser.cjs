// Walk through the actual pages from disk, with no server or network.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(resolve(__dirname,"../02-parser.html")).href;

async function check(browser,width,height,touch) {
  const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,
    reducedMotion:touch?"reduce":"no-preference"});
  page.setDefaultTimeout(5300);
  const failures=[];
  page.on("pageerror",e=>failures.push(e.message));
  page.on("requestfailed",r=>failures.push(r.url()));
  const get=s=>page.locator(s);
  const text=s=>get(s).innerText();
  const pick=async s=>touch?get(s).tap():get(s).click();
  const choice=(id,k)=>pick(`#${id} .pt-choices button:nth-child(${k})`);
  const step=(id,key)=>get(`#${id} .pt-controls input`).press(key);
  const title=id=>text("#"+id+" figcaption b");
  const checkWidth=async()=>assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.goto(url);
  assert.equal(await get(".tree-demo:visible").count(),7);
  assert.equal(await get(".tree-fallback:visible").count(),0);
  await checkWidth();
  assert.match(await title("grouping"),/= 7/);
  const two=get('#grouping [data-k="2"]');
  if(!touch) {
    await two.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('#grouping .pt-edges').style.opacity==="1");
    const box=await two.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x-75,box.y-20,{steps:8});
    await page.mouse.up();
  } else await choice("grouping",1);
  assert.match(await title("grouping"),/= 9/);
  assert.match(await title("numbering"),/#2 \* #3/);
  await two.press("ArrowRight");
  assert.match(await title("grouping"),/= 7/);
  await get("#pt-source").fill("(1 + 2 * 3");
  await pick("#grouping form button");
  assert.match(await text(".pt-error"),/Close/);
  await get("#pt-source").fill("(1 + 2) * 3");
  await get("#pt-source").press("Enter");
  assert.equal(await text(".pt-error"),"");
  assert.match(await title("grouping"),/= 9/);
  await pick('#pt-rows button[aria-label="Follow child 2"]');
  assert.equal(await title("numbering"),"#2 = #0 + #1");
  await step("numbering","Home");
  assert.equal(await get("#pt-rows div:visible").count(),0);
  for(let k=1;k<=5;k++) {
    await step("numbering","ArrowRight");
    assert.equal(await get("#pt-rows div:visible").count(),k);
  }
  await choice("numbering",2);
  assert.equal(await title("numbering"),"#4 = #0 + #3");
  await pick('#numbering [data-node="3"]');
  assert.equal(await get("#numbering .pt-node:not(.pt-muted)").count(),3);
  assert.match(await title("climbing"),/3 ≥ 3/);
  await choice("climbing",2);
  assert.match(await title("climbing"),/2 < 3/);
  await step("climbing","End");
  assert.match(await title("climbing"),/= 3$/);
  await pick("#pt-plus");
  assert.match(await title("climbing"),/2 ≥ 2/);
  await step("climbing","End");
  assert.match(await title("climbing"),/= 7$/);
  await choice("recursion",3);
  assert.match(await text("#recursion figcaption"),/#15 has one child, #14/);
  assert.match(await title("operand"),/Byte 18/);
  await pick("#operand button");
  assert.match(await title("operand"),/#0 \* #1/);
  await get("#readings select").selectOption("2");
  await step("readings","End");
  assert.equal(await title("readings"),"5");
  await get("#readings .pt-value input").press("End");
  assert.equal(await title("readings"),"26");
  assert.match(await text("#square figcaption"),/gives 26/);
  await pick('#readings [data-node="2"]');
  assert.match(await text("#square figcaption"),/gives 25/);
  await pick("#square .pt-local button:first-child");
  assert.match(await text("#square figcaption"),/gives 26/);
  for(const [i,expected] of ["26","((x * x) + 1.0)","2","((x × x) + 1)"].entries()) {
    await choice("readings",i+1);
    await step("readings","End");
    assert.equal(await title("readings"),expected);
    await pick("#pt-change");
    await step("square","End");
    assert.match(await title("square"),/no longer commutes/);
    await checkWidth();
    await pick("#pt-change");
    await step("square","End");
    assert.match(await title("square"),/agree/);
    assert((await text("#square figcaption")).includes(expected));
  }
  await pick("#square .pt-play");
  await get("#square .pt-play[aria-label^=Pause]").waitFor();
  await pick("header [data-contents]");
  assert.match(await get("#square .pt-play").getAttribute("aria-label"),/^Play/);
  await page.keyboard.press("Escape");
  await get(".pt-proof summary").first().click();
  assert.match(await text(".pt-proof[open]"),/Uniqueness/);
  await get(".pt-proof summary").last().click();
  assert.match(await text("article"),/Nat\(U/);
  await checkWidth();
  await pick(".turn a:last-child");
  await page.waitForURL("**/03-interpreter.html");
  assert.deepEqual(failures,[]);
  await page.close();
  console.log(`Chapter 2 passed at ${width} × ${height}`);
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    for(const args of [[1400,900,false],[390,844,true],[320,640,true]]) await check(browser,...args);
    const plain=await browser.newPage({javaScriptEnabled:false,offline:true});
    await plain.goto(url);
    assert.equal(await plain.locator(".tree-demo:visible").count(),0);
    assert.match(await plain.locator("article").innerText(),/two trees\s+─+ join/);
    console.log("Static chapter passed");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
