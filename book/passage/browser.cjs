// Optional browser replay. Readers need neither Node nor Playwright.
const assert = require("node:assert/strict");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

const file = process.argv[2] || resolve(__dirname, "index.html");
const url = pathToFileURL(resolve(file)).href;

async function walkthrough(browser, width, height, motion) {
  const errors = [];
  const page = await browser.newPage({
    viewport: {width, height},
    reducedMotion: motion ? "no-preference" : "reduce",
    hasTouch: !motion
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("requestfailed", req => errors.push(req.url()));
  await page.route("**/*", route => {
    if (route.request().url().startsWith("file:")) return route.continue();
    return route.abort();
  });
  const pick = s => motion ? page.locator(s).click() : page.locator(s).tap();
  const caption = () => page.locator("#caption").innerText();
  async function at(number) {
    await page.waitForFunction(n => Number(document.querySelector("#figNo").textContent) === n, number);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  async function next(id, number) {
    await pick("#"+id+" .next");
    await at(number);
    // Both halves of section 5 share one figure number.
    await page.waitForFunction(id => {
      const target = document.querySelector(document.querySelector("#"+id+" .next").hash);
      return Math.abs(target.getBoundingClientRect().top - parseFloat(getComputedStyle(target).scrollMarginTop)) < 2;
    }, id);
  }

  await page.goto(url+(file.endsWith("03-interpreter.html")?"#study":""));
  await at(1);
  await pick("#forward");
  assert.equal(await page.locator("#time").inputValue(), "1");
  await page.locator("#time").focus();
  await page.keyboard.press("End");
  assert.match(await caption(), /2 \+ 1 = 3/);
  await next("calls", 2);
  await pick("#to");
  await page.waitForFunction(() => document.querySelector("#time").value === "200");
  await next("sum", 3);
  await pick('[data-key="turn-2"]');
  await page.locator('[data-key="turn-3"]').focus();
  await page.keyboard.press("Enter");
  assert.match(await caption(), /x \+ \(\(1 \+ 1\) \+ 1\)/);
  for (let j=0; j<5; j++) await pick("#right");
  assert.match(await caption(), /All five/);
  await next("rotate", 4);
  await pick('[data-value="lost"]');
  await pick('[data-key="vertex-0"]');
  assert.match(await caption(), /9007199254740992/);
  await pick("#right");
  assert.match(await caption(), /Answer changed/);
  await pick('[data-value="branch"]');
  assert.match(await caption(), /return 7/);
  await pick('[data-key="vertex-1"]');
  await pick("#right");
  assert.match(await caption(), /Same answer/);
  await pick('[data-value="sum"]');
  assert.match(await caption(), /Answer changed/);
  await pick('[data-key="vertex-0"]');
  await pick('[data-value="branch"]');
  assert.match(await caption(), /return 9/);
  await pick("#source");
  assert.match(await page.locator("#snippet").textContent(), /if 9007199254740992 < .* then 7 else 9;/);
  await pick("#close");
  await pick('[data-value="sum"]');
  await next("pentagon", 5);
  const power = e => `#powers [data-value="${e}"]`;
  const probe = d => `[data-key="probe-${4+d}"]`;
  const selected = async s => assert.equal(await page.locator(s).getAttribute("aria-pressed"), "true");
  const atGrid = async t => {
    await page.waitForFunction(t=>document.querySelector("#stretch").value===String(t) &&
      document.querySelector("#stretch").getAttribute("aria-valuetext").includes("spacing"),t);
  };
  const movingGrid = () => page.locator("#flights circle").evaluateAll(nodes =>
    nodes.slice(0,9).map(p=>p.cx.baseVal.value));
  await selected('[data-key="point-3"]');
  assert.match(await caption(), /1\.011₂ × 23 = 11/);
  const base=await movingGrid();
  assert.equal(base.length,9);
  await pick("#double");
  await atGrid(100);
  assert.deepEqual(await movingGrid(),base.map(x=>300+2*(x-300)));
  assert.match(await caption(), /1\.011₂ × 24 = 22/);
  await pick("#double");
  await atGrid(200);
  assert.deepEqual(await movingGrid(),base.map(x=>300+4*(x-300)));
  assert.match(await caption(), /1\.011₂ × 25 = 44/);
  await pick("#halve");
  await atGrid(100);
  await pick('[data-key="point-6"]');
  await page.locator('[data-key="point-6"]').focus();
  await page.keyboard.press("ArrowRight");
  await selected('[data-key="point-7"]');
  assert.match(await caption(), /1\.111₂ × 24 = 30/);
  await pick("#symmetry");
  assert.match(await page.locator("#panel").innerText(), /15 → 30 → 60/);
  await pick("#close");
  await pick("#source");
  assert.match(await page.locator("#snippet").innerText(), /twice\(twice\(15\)\)/);
  await pick("#close");
  await pick("#reset");
  await atGrid(0);
  await pick("#play");
  await atGrid(200);
  await next("doubling", 5);
  if (motion) {
    await page.waitForFunction(()=>document.querySelector("#branches").textContent.includes("Four bits"));
    await page.waitForFunction(()=>document.querySelector("#lens").getAttribute("opacity")==="1");
  }
  assert.equal(await page.locator("#branches").textContent(),"");
  await selected(power(53));
  await selected(probe(1));
  assert.match(await caption(), /x \+ 1 is halfway between x and x \+ 2/);
  await pick("#source");
  assert.equal(await page.locator("#snippet").innerText(), "9007199254740992 + 1;");
  assert.match(await page.locator("#panel").innerText(), /integer · 9007199254740993[\s\S]*interpreter · 9007199254740992/);
  await pick("#close");
  await pick(power(50));
  assert.match(await page.locator("#dimensions").textContent(), /⅛ unit¼ unit/);
  await pick(power(52));
  assert.match(await caption(), /fits exactly/);
  await page.locator(power(52)).focus();
  await page.keyboard.press("ArrowRight");
  await selected(power(53));
  await page.waitForFunction(() => document.querySelector("#dimensions").getAttribute("opacity") === "1");
  // Measure the plotted points on the ruler, excluding arcs clipped at its ends.
  const offsets = await page.locator("#branches circle").evaluateAll(points =>
    points.map(p => (p.cx.baseVal.value-300)/65).filter(d => Math.abs(d)<=4).sort((a,b)=>a-b));
  assert.deepEqual(offsets, [-4,-3,-2,-1,0,2,4]);
  await pick(probe(-1));
  assert.match(await caption(), /x − 1 fits exactly/);
  await page.locator(probe(-1)).focus();
  await page.keyboard.press("ArrowRight");
  await selected(probe(0));
  if (motion) {
    const tick = async d => {
      const box=await page.locator(probe(d)).boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:6});
    };
    await tick(0);
    await page.mouse.down();
    await tick(3);
    await page.mouse.up();
  } else await pick(probe(3));
  await selected(probe(3));
  await pick(power(54));
  assert.match(await caption(), /x \+ 3 is closer to x \+ 4 than to x/);
  await pick("#why53");
  assert.match(await page.locator("#panel").innerText(), /53 significant binary digits/);
  assert.deepEqual(await page.locator(".binary .extra").allTextContents(), ["","","1",""]);
  await pick("#close");
  await pick("#play");
  await selected(power(50));
  if (motion) await page.waitForSelector(power(51)+'[aria-pressed="true"]');
  await pick("#play");
  await pick("#reset");
  await selected(power(53));
  await selected(probe(1));
  await next("float64", 6);
  const shape=i=>`[data-key="shape-${i}"]`, node=i=>`[data-key="step-${i}"]`;
  const scrub=async n=>page.locator("#time").evaluate((bar,n)=>{
    bar.value=n;
    bar.dispatchEvent(new Event("input"));
  },n);
  const finished=async n=>page.waitForFunction(n=>document.getElementById("time").value===String(n),n);
  const tally=()=>page.locator("#runningError").textContent();
  const badges=()=>page.locator("#vertices .light").allTextContents();
  await finished(100);
  assert.match(await caption(), /x \+ 1 rounds to x/);
  assert.equal(await tally(),"−1");
  // At the second gap the first loss is already in the tree. The
  // second one is incurred only when the sum moves onto a blue dot.
  await scrub(150);
  await selected(node(1));
  assert.match(await caption(), /Halfway/);
  assert.equal(await tally(),"−1");
  assert.equal(await page.locator("#returned").textContent(),"");
  await scrub(200);
  assert.equal(await tally(),"−2");
  await scrub(150);
  assert.equal(await tally(),"−1");
  await scrub(300);
  assert.equal(await tally(),"−3");
  assert.equal((await badges()).filter(t=>t==="−1").length,3);
  await pick("#inherited");
  await selected(shape(1));
  await selected(node(2));
  await finished(300);
  assert.match(await caption(), /x \+ 2 fits exactly/);
  assert.match(await caption(), /lost one in its left branch/);
  assert.equal(await tally(),"−1");
  assert.deepEqual(await page.locator("#returned text").allTextContents(),["x + 2"]);
  await pick(shape(2));
  await scrub(300);
  assert.match(await caption(), /x \+ 3 rounds to x \+ 4/);
  await page.locator(shape(4)).focus();
  await page.keyboard.press("Enter");
  await selected(shape(4));
  await scrub(200);
  assert.match(await caption(), /x \+ 2 fits exactly/);
  assert.equal(await tally(),"0");
  await pick("#source");
  assert.equal(await page.locator("#snippet").textContent(),"(9007199254740992 + (1 + 1)) + 1;");
  await pick("#close");
  await pick(node(0));
  await selected(node(0));
  await scrub(100);
  assert.match(await caption(),/1 \+ 1 = 2 exactly/);
  await pick("#forward");
  await selected(node(1));
  await pick("#back");
  await selected(node(0));
  await pick('#compare [data-value="3"]');
  await selected(shape(3));
  await pick("#play");
  assert.equal(await page.locator("#play").getAttribute("aria-label"),"Play");
  await scrub(200);
  assert.match(await caption(), /2 \+ 1 = 3 exactly/);
  assert.equal(await tally(),"0");
  await pick("#play");
  await finished(300);
  assert.match(await caption(), /x \+ 3 rounds to x \+ 4/);
  assert.equal(await tally(),"+1");
  await pick("#reset");
  await selected(shape(0));
  await selected(node(0));
  await next("rounding", 7);
  for (const [route, expected] of [["ABC", "A 0 → B +4 → C 0"], ["AEDC", "A 0 → E −4 → D −4 → C 0"]]) {
    await pick(`[data-path="${route}"]`);
    await page.waitForFunction(s => document.querySelector("#caption").innerText.includes(s), expected);
  }
  await pick("#binary");
  assert.equal(await page.locator("#bits").inputValue(), "53");
  await pick("#why");
  assert.match(await page.locator("#panel").innerText(), /18014398509481990 → 18014398509481992/);
  await pick("#close");
  await next("paths", 8);
  await pick("#left");
  await pick("#right");
  await pick("#source");
  assert.match(await page.locator("#snippet").textContent(), /9007199254740998/);
  await pick("#close");
  await pick("#algebra");
  assert.match(await page.locator("#square").textContent(), /x = x/);
  await pick('#pair [data-value="3"]');
  assert.match(await page.locator("#square").textContent(), /x \+ 4 = x \+ 4/);
  await page.keyboard.press("Escape");
  await pick("#geometry");
  await pick("#close");
  await pick("#contents");
  await pick('#panel a[href="#calls"]');
  await at(1);
  await page.close();
  assert.deepEqual(errors, []);
  console.log(`${width} × ${height}, ${motion ? "motion" : "touch and reduced motion"} passed`);
}

async function main() {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM});
  try {
    await walkthrough(browser, 1366, 840, true);
    await walkthrough(browser, 390, 844, false);
    await walkthrough(browser, 320, 640, false);
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
