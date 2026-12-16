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
    // Wait for the destination text to reach the top of its reading column.
    await page.waitForFunction(id => {
      const target = document.getElementById(id).nextElementSibling;
      return Math.abs(target.getBoundingClientRect().top - parseFloat(getComputedStyle(target).scrollMarginTop)) < 2;
    }, id);
  }

  await page.goto(url);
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
  await next("pentagon", 5);
  await pick('[data-value="3"]');
  await pick("#forward");
  await pick("#forward");
  assert.match(await caption(), /x \+ 4/);
  await next("rounding", 6);
  for (const [route, expected] of [["ABC", "A 0 → B +4 → C 0"], ["AEDC", "A 0 → E −4 → D −4 → C 0"]]) {
    await pick(`[data-path="${route}"]`);
    await page.waitForFunction(s => document.querySelector("#caption").innerText.includes(s), expected);
  }
  await pick("#binary");
  assert.equal(await page.locator("#bits").inputValue(), "53");
  await pick("#why");
  assert.match(await page.locator("#panel").innerText(), /18014398509481990 → 18014398509481992/);
  await pick("#close");
  await next("paths", 7);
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
