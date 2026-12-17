// Film the actual chapter slider at fixed intervals, independent of machine speed.
const {chromium} = require("playwright");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const assert = require("node:assert/strict");

const slides = [
  ["Source", "One byte.", "Count from zero. The plus sign in the definition of fib is at byte 65."],
  ["Lexer", "One token.", "The spaces fall away. The token remembers its place in the source."],
  ["Parser", "One node.", "The parser gives the addition two children and a number of its own."],
  ["Interpreter", "54 additions.", "Each blue cross is a visit to that same node while computing fib(10)."]
];

async function capture(browser) {
  const page = await browser.newPage({viewport:{width:1024,height:420}, offline:true, reducedMotion:"reduce"});
  await page.goto(pathToFileURL(resolve(__dirname,"../01-lexer.html")).href);
  await page.locator("#plus svg").first().waitFor();
  await page.evaluate(() => {
    const sheet = document.createElement("div");
    sheet.id = "preview";
    sheet.innerHTML = '<div><header>Follow the plus</header><h1></h1><p></p><footer></footer></div>';
    sheet.append(document.querySelector(".pl-paper"));
    document.body.append(sheet);
  });
  await page.addStyleTag({content:`
    #preview { position:fixed; inset:0; background:var(--paper); z-index:9999;
      display:grid; grid-template-columns:354px 640px; align-items:center; gap:12px }
    #preview > div:first-child { padding:0 0 0 38px }
    #preview header { font:18px var(--mono); text-transform:uppercase; letter-spacing:.1em; color:var(--blue) }
    #preview h1 { margin:46px 0 14px; font:56px/1 var(--serif); letter-spacing:-.05em }
    #preview p { font:22px/1.35 var(--sans); height:116px; color:var(--quiet) }
    #preview footer { display:flex; align-items:center; gap:10px; font:18px var(--mono); color:var(--blue); margin-top:22px }
    #preview i { width:12px; height:12px; border:1.5px solid; border-radius:50% }
    #preview i.on { background:currentColor }
    #preview span { margin-left:9px }
    #preview svg { max-height:none }
  `});
  const image = name => resolve(__dirname,"../../docs/images/follow-the-plus."+name);
  const gif = spawn("ffmpeg", ["-v","error","-y","-f","image2pipe","-framerate","15","-i","-",
    "-filter_complex","split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:diff_mode=rectangle",
    "-loop","0",image("gif")], {stdio:["pipe","ignore","inherit"]});
  const finished = once(gif,"exit");
  try {
    for (let i=0; i<slides.length; i++) {
      const frames = [1,18,18,30][i];
      for (let j=1; j<=frames; j++) {
        await page.evaluate(({t,slides}) => {
          const bar = document.querySelector(".pl-controls input");
          bar.value = t;
          bar.dispatchEvent(new Event("input"));
          const index = Math.round(t);
          const [name,title,copy] = slides[index];
          document.querySelector("#preview h1").textContent = title;
          document.querySelector("#preview p").textContent = copy;
          document.querySelector("#preview footer").innerHTML = slides.map((_,k)=>
            '<i class="'+(k===index?"on":"")+'"></i>').join("") + "<span>"+name+"</span>";
        }, {t:i-1+j/frames,slides});
        const still = j===frames;
        const frame = await page.screenshot(still && i===3 ? {path:image("png")} : {});
        for (let n=0; n<(still ? (i===3 ? 54 : 31) : 1); n++) {
          if (!gif.stdin.write(frame)) await once(gif.stdin,"drain");
        }
      }
    }
    assert.equal(await page.locator("#preview [data-rank]").count(),54);
  } finally {
    gif.stdin.end();
    assert.equal((await finished)[0],0);
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
  try { await capture(browser); } finally { await browser.close(); }
})();
