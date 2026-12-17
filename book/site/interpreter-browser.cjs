// Replay the chapter from disk. The separate essay has its own walkthrough.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(resolve(__dirname,"../03-interpreter.html")).href;

async function check(browser,width,height,touch) {
  const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,
    reducedMotion:touch?"reduce":"no-preference"});
  page.setDefaultTimeout(5500);
  const failures=[];
  page.on("pageerror",e=>failures.push(e.message));
  page.on("requestfailed",r=>failures.push(r.url()));
  const get=s=>page.locator(s);
  const pick=s=>touch?get(s).tap():get(s).click();
  const option=(id,i,group=1)=>pick(`#ev-${id} .ev-options:nth-child(${group}) button:nth-child(${i})`);
  const title=id=>get(`#ev-${id} figcaption b`).textContent();
  const player=id=>get(`#ev-${id} .ev-player input`);
  const checkWidth=async()=>assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.goto(url);
  assert.equal(await get(".ev:visible").count(),10);
  assert.equal(await get(".ev-fallback:visible").count(),0);
  await checkWidth();
  await player("choice").press("End");
  assert.match(await title("choice"),/returns 7/);
  await option("choice",2,3);
  await player("choice").press("End");
  assert.match(await title("choice"),/forever\(0\) calls/);
  await option("choice",3,3);
  assert.match(await title("choice"),/Undefined/);
  assert(!await player("choice").isVisible());
  await option("choice",1,3);
  await player("choice").press("Home");
  await player("choice").press("ArrowRight");
  assert.match(await title("choice"),/condition returns 1/);
  await pick("#ev-names button:nth-of-type(2)");
  assert.match(await title("slots"),/slot 1/);
  await pick("#ev-names button:last-of-type");
  assert.match(await title("slots"),/Function 0/);
  await pick("#ev-notation sub button");
  assert.match(await title("environment"),/environment/);
  await get("#ev-environment .ev-values input").first().press("Home");
  await get("#ev-environment .ev-values input").last().press("End");
  assert.match(await title("environment"),/0 − 12 = -12/);
  await option("frames",1,3);
  assert.match(await title("frames"),/child/);
  await option("frames",2,3);
  assert.match(await title("frames"),/Three/);
  assert.match(await title("calls"),/fib\(3\) returns 2/);
  const input=get("#ev-calls .ev-tally input");
  await input.press("ArrowRight");
  assert.match(await title("calls"),/fib\(4\) returns 3/);
  await player("calls").press("Home");
  for(let i=0;i<3;i++)await player("calls").press("ArrowRight");
  assert.equal(await get(".ev-stack").innerText(),"fib(4) → fib(3)");
  await player("calls").press("ArrowLeft");
  assert.equal(await get(".ev-stack").innerText(),"fib(4)");
  await input.press("End");
  assert.match(await title("calls"),/returns 55/);
  assert.equal(await get(".ev-tally label span").innerText(),"fib(10)");
  assert.equal(await get(".ev-tally > span").innerText(),"109 / 109 entered");
  assert.equal(await get("#ev-calls .ev-pair svg:last-of-type .ev-disc").count(),109);
  await input.press("Home");
  assert.match(await title("calls"),/returns 1/);
  await pick("#ev-calls .ev-play");
  await pick("header [data-contents]");
  assert(!await get('#ev-calls .ev-play[title=Pause]').count());
  await page.keyboard.press("Escape");
  await option("advance",3);
  await player("advance").press("End");
  assert.match(await title("advance"),/return 7/);
  await option("advance",2,3);
  await player("advance").press("End");
  assert.match(await title("advance"),/return 9/);
  await player("advance").press("ArrowLeft");
  assert.match(await get("#ev-advance figcaption").innerText(),/halfway/);
  await option("advance",4);
  await player("advance").press("End");
  assert.match(await title("advance"),/return 7/);
  for(const [i,expected] of ["x","x+2","x+4"].entries()) {
    await option("grid",i+2,2);
    assert.equal(await title("grid"),`x + ${i+1} → ${expected}`);
  }
  await option("grid",1,2);
  const answers=()=>get("#ev-squares .ev-pair svg").evaluateAll(list=>list.map(s=>s.getAttribute("aria-label")));
  assert.match((await answers())[0],/Blue gives x\+2. Orange gives x\+2/);
  assert.match((await answers())[1],/Blue gives x\+2. Orange gives x\./);
  await option("squares",1);
  await player("squares").press("End");
  for(const answer of await answers())assert.match(answer,/Blue gives 6. Orange gives 6/);
  await option("squares",3);
  await player("squares").press("End");
  assert.match(await title("squares"),/agree/);
  await pick("header [data-contents]");
  await pick('#book-menu a[href$="#study"]');
  await page.waitForURL(url+"#study");
  await page.waitForFunction(()=>{
    const top=document.querySelector("#study").getBoundingClientRect().top;
    return Math.abs(top-parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))<2;
  });
  const figure=get("#ev-rotate");
  const beside=target=>`.rot-tree button[data-target="${target}"]`;
  const clockwise=get(beside("E"));
  const rest=()=>get("#ev-rotate:not(.turning)").waitFor();
  const trail=async (trees,edges)=>{
    await rest();
    assert.equal(await get(".rot-vertex").count(),trees);
    assert.equal(await get(".rot-side").count(),edges);
    assert.equal(await get(".rot-map polygon").count(),Number(edges===5));
  };
  await trail(1,0);
  await figure.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  if(!touch) {
    // Pull a branch out and bring it back before committing the rotation.
    const {x,y,width:w,height:h}=await clockwise.boundingBox();
    await page.mouse.move(x+w/2,y+h/2);
    await page.mouse.down();
    await page.mouse.move(x+100,y);
    assert(await get("#ev-rotate.turning").count());
    await page.mouse.move(x+w/2,y+h/2);
    await page.mouse.up();
    await trail(1,0);
    await page.mouse.down();
    await page.mouse.move(x+105,y,{steps:4});
    await page.mouse.up();
  } else await pick(beside("E"));
  await trail(2,1);
  assert.match(await title("observe"),/^E ·/);
  await get(beside("D")).press("Enter");
  await trail(2,1);
  for(const [i,name] of [..."CBAE"].entries()) {
    await pick(beside(name));
    await trail(Math.min(5,3+i),i+2);
  }
  assert.match(await title("rotate"),/associahedron/);
  await pick(".rot-nav button:last-child");
  await trail(1,0);
  for(const name of "EABCD") {
    await get(beside(name)).press("Space");
    await rest();
  }
  await trail(5,5);
  assert.equal(await get(".rot-head output").innerText(),"x + ((1 + 1) + 1)");
  await pick(".rot-nav button:first-child");
  await pick(".rot-nav button:first-child");
  await trail(2,1);
  if(!touch) {
    await pick(".rot-nav button:first-child");
    await get(".rot-map polygon").waitFor({timeout:9000});
    await trail(5,5);
  }
  const sums=["x","x+2","x+4","x+4","x+4"];
  const rounded=[3,1,1,1,1];
  for(const [t,branches] of ["97777","99777","99999"].entries()) {
    await option("observe",t+1,2);
    assert.equal(await get(".obs-flow .ev-box").count(),t===2?4:5);
    for(const [i,result] of [...branches].entries()) {
      const btn=get('#ev-observe [role="button"]').nth(i);
      if(t===1) await btn.press("Enter");
      else if(touch) await btn.tap();
      else await btn.click();
      assert.equal(await btn.getAttribute("aria-pressed"),"true");
      assert((await title("observe")).endsWith(`→ ${sums[i]} → ${result}`));
      assert.equal(await get("#ev-observe .rounded").count(),rounded[i]);
    }
  }
  await pick(".ev-proof:has(#ev-factor) summary");
  assert.match(await title("factor"),/3 answers/);
  await option("factor",2,3);
  assert.match(await title("factor"),/2 answers/);
  await option("factor",3);
  assert.match(await title("factor"),/One possible image · 7/);
  await option("factor",1,3);
  assert.match(await title("factor"),/2 answers/);
  await option("factor",1);
  assert.match(await title("factor"),/One possible image · 7/);
  await checkWidth();
  assert.deepEqual(await page.evaluate(()=>{
    const ids=[...document.querySelectorAll("[id]")].map(el=>el.id);
    return ids.filter((id,i)=>ids.indexOf(id)!==i);
  }),[]);
  assert.deepEqual(failures,[]);
  await page.close();
  console.log(width+" × "+height+" interpreter passed");
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    await check(browser,1366,890,false);
    await check(browser,390,844,true);
    await check(browser,320,640,true);
    const page=await browser.newPage({javaScriptEnabled:false,offline:true});
    await page.goto(url);
    assert.equal(await page.locator(".ev:visible").count(),0);
    assert.match(await page.locator(".ev-fallback").first().innerText(),/forever/);
    assert.match(await page.locator("#ev-rotate + .ev-fallback").innerText(),/D → E → A → B → C → D/);
    assert.match(await page.locator("#ev-observe + .ev-fallback").innerText(),/B\s+x \+ 2\s+7\s+9/);
    await page.locator(".ev-proof:has(#ev-factor) summary").click();
    assert.match(await page.locator(".ev-proof:has(#ev-factor) pre").innerText(),/nonempty words/);
    console.log("Static edition passed");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
