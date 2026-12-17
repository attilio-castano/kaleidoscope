(() => {
  const $=id=>document.getElementById(id);
  const stops=[...document.querySelectorAll("[data-stop]")];
  const {tokens,result}=Exhibit;
  const script=document.querySelector(".program code");
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const scenes=[
    ["One program","The source asks for fib(10)."],
    ["From characters to tokens",`The lexer finds ${tokens.length-1} tokens. Four say fib. Just one says +.`],
    ["A finite syntax tree","The + joins two calls, fib(x−1) on the left and fib(x−2) on the right."],
    ["Names find their definitions","Three places call fib. All three point to the same definition."],
    ["One body, many calls","The interpreter starts with x = 10. Each new call gets its own x."],
    [`fib(10) = ${result}`,"Recorded with our Mojo interpreter. Part II begins with arithmetic. Fibonacci needs control flow."]
  ];
  const lines=Object.assign(document.createElement("span"),{className:"listing"});
  // Retain the original byte positions in the display.
  let offset=0;
  for (const [a,b,kind] of tokens) {
    lines.append(Exhibit.source.slice(offset,a));
    const spelling=Exhibit.source.slice(a,b);
    const word=document.createElement(spelling==="+"?"a":kind==="keyword"?"b":kind==="number"?"strong":"span");
    if(spelling==="+") {
      word.href="book/part-i.html#plus";
      word.title="Follow the plus sign into Part I";
      word.setAttribute("aria-label",word.title);
    }
    word.textContent=spelling;
    lines.append(word);
    offset=b;
  }
  script.replaceChildren(lines);
  $("answer").textContent=result;
  const signal=$("traveller");
  let stage=-1, timer, animation;
  function pause() {
    clearTimeout(timer);
    timer=undefined;
    $("follow").innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 20 12 7 20Z" fill="currentColor"/></svg>';
    $("follow").setAttribute("aria-label","Play the interpreter route");
  }
  function show(i) {
    const previous=stage;
    stage=i;
    cancelAnimationFrame(animation);
    signal.setAttribute("visibility","hidden");
    stops.forEach((stop,j)=>stop.setAttribute("aria-pressed",i===j));
    $("description").innerHTML=`<b>${scenes[i][0]}</b><small>${scenes[i][1]}</small>`;
    $("prev").disabled=i===0;
    $("next").disabled=i===stops.length-1;
    for(const el of lines.children) {
      el.classList.toggle("lit",el.textContent===["10","fib","+","fib","x","10"][i]);
    }
    if(motion.matches || Math.abs(i-previous)!==1 || previous<0) return;
    const from=stops[previous].transform.baseVal[0].matrix.f, to=stops[i].transform.baseVal[0].matrix.f;
    const start=performance.now();
    function move(now) {
      const t=Math.max(0,Math.min(1,(now-start)/640));
      signal.setAttribute("cy",from+(to-from)*t*t*(3-2*t));
      signal.setAttribute("visibility",t===1?"hidden":"visible");
      if(t<1) animation=requestAnimationFrame(move);
    }
    animation=requestAnimationFrame(move);
  }
  function choose(i) { pause();show(i); }
  stops.forEach((el,i)=>{
    // Include the blank space between each glyph and its label in the hit area.
    const {x,y,width,height}=el.getBBox();
    const padding=Math.max(4,(58-height)/2);
    el.insertAdjacentHTML("afterbegin",`<rect x="${x-6}" y="${y-padding}" width="${width+12}" height="${height+2*padding}" fill="transparent"/>`);
    if (!motion.matches && !location.hash) {
      el.querySelectorAll(".face").forEach(face=>face.animate(
        [{strokeWidth:2},{strokeWidth:4},{strokeWidth:2}],
        {duration:650,delay:250+i*275,easing:"ease-in-out"}
      ));
    }
    el.onclick=()=>choose(i);
    el.onkeydown=e=>{
      if (e.key==="Enter"||e.key===" ") { e.preventDefault();choose(i); }
    };
  });
  $("prev").disabled=true;
  $("prev").onclick=()=>choose(Math.max(0,stage-1));
  $("next").onclick=()=>choose(Math.min(stage+1,stops.length-1));
  pause();
  $("follow").onclick=()=>{
    if(timer) return pause();
    $("follow").innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4"/></svg>';
    $("follow").setAttribute("aria-label","Pause");
    function tick() {
      show((stage+1)%stops.length);
      if(stage===stops.length-1) pause();
      else timer=setTimeout(tick,2400);
    }
    tick();
  };
  function reveal() {
    if(location.hash==="#plus") {
      choose(2);
      $("description").innerHTML="<b>Byte 65 → #12 → 54 additions</b><small>We know what the interpreter does. Where will the two compilers put the addition?</small>";
      return;
    }
    if (!/^#part-[1-5]$/.test(location.hash)) return;
    const panel=$(location.hash.slice(1));
    panel.open=true;
    panel.scrollIntoView({block:"start"});
  }
  addEventListener("hashchange",reveal);
  document.querySelectorAll('#journey a, #book-menu a[href*="#part-"]').forEach(a=>a.addEventListener("click",()=>{
    $(a.getAttribute("href").split("#")[1]).open=true;
  }));
  addEventListener("hashchange",pause);
  document.addEventListener("bookmenuopen",pause);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
  reveal();
})();
