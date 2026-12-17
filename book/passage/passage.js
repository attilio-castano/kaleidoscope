(() => {
  const $ = id => document.getElementById(id);
  const all = query => [...document.querySelectorAll(query)];
  const study = $("study");
  const sections = all(study?"#study section":"section");
  const titles = ["Call tree","From calls to sums","Rotation","The associahedron","Multiplicative symmetry","Tree and number line","Two paths","Local errors"];
  const {evaluate,trees,names,sample,expression,events,start} = Sums;
  const action = {
    play:'<path d="M7 4 20 12 7 20Z" fill="currentColor"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    prev:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
    reset:'<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 .5 5"/>'
  };
  const icon = type => `<svg aria-hidden="true" viewBox="0 0 24 24">${action[type]}</svg>`;
  const btn = (id,type,label) => `<button id="${id}" class="icon ${type==="play"?"primary":""}" aria-label="${label}" title="${label}">${icon(type)}</button>`;
  document.documentElement.classList.toggle("still",matchMedia("(prefers-reduced-motion: reduce)").matches);

  let scene=-1, timer=0, morph=0, turn=start, map=start;
  let visited=new Set([turn]), trail=[start], kind="small", step=0, side=0;
  let event=0, phase=1, bits=4, ledger=2, route="", stops=[0];
  let exponent=53, probe=1;
  let ruler=false, point=3, stretch=0, drawGrid;
  let tracing=false, progress=1, stepFigure, trace;
  const fraction = el => el.style.setProperty("--frac",100*(+el.value - +el.min)/(el.max-el.min)+"%");
  const press = (id,value) => all("#"+id+" button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.value===String(value)));
  let lastCaption="";
  const caption = (line,sub="") => {
    const content=`<span>${line}</span>${sub?`<small>${sub}</small>`:""}`;
    if (content!==lastCaption) $("caption").innerHTML=content;
    lastCaption=content;
  };
  const setPlaying = () => {
    if (!$("play")) return;
    const label=timer||tracing?"Pause":"Play";
    $("play").innerHTML=icon(timer||tracing?"pause":"play");
    $("play").setAttribute("aria-label",label);
    $("play").title=label;
  };
  function stop() {
    clearInterval(timer); timer=0;tracing=false;
    cancelAnimationFrame(morph);
    setPlaying();
  }

  function transport(max,label) {
    $("tools").innerHTML=`<div class="controls">
      ${btn("play","play","Play")}${btn("back","prev","Previous step")}
      <label><input type="range" aria-label="${label}" id="time" min="0" max="${max}">
      <span class="count" id="timeValue"></span></label>
      ${btn("forward","next","Next step")}</div>`;
  }
  function player(max, label, get, update, delay) {
    transport(max,label);
    $("time").oninput=e=>{stop(); update(+e.target.value,0)};
    $("back").onclick=()=>{stop();update(Math.max(0,get()-1),0)};
    $("forward").onclick=()=>{stop();update(Math.min(max,get()+1),450)};
    $("play").onclick=()=>{
      if (timer) return stop();
      if (get()>=max) update(0,0);
      timer=setInterval(()=>{
        update(get()+1,Math.min(delay*.78,850));
        if (get()>=max) stop();
      },delay);
      setPlaying();
    };
  }

  function position(i,label) {
    const bar=$("time");
    bar.value=i;
    fraction(bar);
    $("timeValue").textContent=label;
    bar.setAttribute("aria-valuetext",label);
    $("back").disabled=i===0;
    $("forward").disabled=i===+bar.max;
  }

  function showCalls(i,ms=0) {
    event=i;
    const {call:c,returning}=events[event];
    const n=c.n;
    const line = i===0 ? 3 : returning ? n<3 ? 1 : 2 : 1;
    all("#code span").forEach((el,j)=>el.classList.toggle("active",j===line));
    const title=`<i>fib</i>(${n})${returning?" → <b>"+c.value+"</b>":""}`;
    let note= n<3?"The base case returns one.":`${n} is at least 3. Evaluate fib(${n-1}) first.`;
    if (i===0) note="One definition. Five calls. Follow the argument x.";
    if (returning && n>=3) note=`${c.left.value} + ${c.right.value} = ${c.value}. ${i===9?"The second addition completes the tree.":"Return to fib(4)."}`;
    if (i===3) note="The left operand is ready. Now evaluate fib(1).";
    if (i===7) note="Back in fib(4), the right operand also needs fib(2).";
    Figure.showCalls(i,ms);
    caption(title,note);
    position(i,`${i+1} / 10`);
  }
  function showSum(f) {
    phase=f;
    Figure.showSum(f);
    const value=Math.round(f*100);
    $("time").value=value;
    fraction($("time"));
    $("time").setAttribute("aria-valuetext",f<.5?"Calls":f<1.5?"Additions":"With x");
    const text=f<.5?"fib(4)":f<1.5?"(1 + 1) + 1":"<i>x</i> + ((1 + 1) + 1)";
    const note=f<.5?"Five calls. Which ones add?":f<1.5?"Both blue signs come from #12. Drag back to see the calls.":"The outer + is new. Both blue additions came from fib(4).";
    caption(text,study?note:"Drag the slider to move between representations.");
    const button=f>=1.5?"Remove <i>x</i>":"Add <i>x</i> on the left";
    if ($("attach").innerHTML!==button) $("attach").innerHTML=button;
  }
  function moveSum(to) {
    stop();
    if (Figure.reduced()) return showSum(to);
    const from=phase, epoch=performance.now();
    function tick(now) {
      const f=Math.min(1,(now-epoch)/780);
      showSum(from+(to-from)*f*f*(3-2*f));
      if(f<1) morph=requestAnimationFrame(tick);
    }
    morph=requestAnimationFrame(tick);
  }
  function pair(left,right,act) {
    $("tools").innerHTML=`<div class="controls"><button id="left">${left}</button><button id="right">${right}</button></div>`;
    $("left").onclick=()=>act(-1);
    $("right").onclick=()=>act(1);
  }
  function showTurn(i,ms=560) {
    turn=i;
    visited.add(i);
    Figure.showRotation(i,visited,ms);
    caption(expression(trees[i],["x",1,1,1]),
      visited.size===5?"All five shapes found. Each step changes just one grouping.":
      `${visited.size} ${visited.size===1?"shape":"shapes"} found · Tap or drag a blue handle.`);
    $("left").textContent="←  Rotate to "+names[(i+4)%5];
    $("right").textContent="Rotate to "+names[(i+1)%5]+"  →";
  }
  const resultsFor=(k,p=53)=>trees.map((_,i)=>evaluate(i,sample(k,p),p));
  let observation="sum";
  function showPentagon(i,ms=500) {
    map=i;
    const data=resultsFor(kind);
    const branch=observation==="branch";
    const answers=data.map(r=>branch?Sums.observe(sample(kind)[0],r.value):r.value);
    press("scale",kind);
    press("observe",observation);
    Figure.showMap(i,data,trail,false,ms,branch?answers:null);
    const values=trail.map(j=>answers[j]);
    const changed=values.some(v=>v!==values[0]);
    const line=trail.length===1 ? `Tree ${names[i]} returns <b>${answers[i]}</b>` :
      trail.map(j=>names[j]).join(" → ")+" · "+(changed?"Answer changed":"Same answer");
    caption(line,branch?`Sum · ${data[i].value} → return ${answers[i]}. Dashes change the branch.`:
      "Solid edges keep the answer. Dashes mark a change.");
    $("mapNote").textContent=branch?{
      small:"All five sums are seven. Each one is greater than four, so every test chooses seven too.",
      lost:"Only A returns nine. Step from B to C. Their sums differ by two, yet both choose seven.",
      round:"All five return seven. Switch back to the sums. Can you spot the odd one out?"
    }[kind]:kind==="small"?"Every intermediate result fits exactly. Try a larger x.":
      kind==="lost"?"A, B and C give three different answers. D is the tree from Fibonacci.":"A and C agree. Select A and use the step buttons to find a route to C that keeps the answer.";
    $("left").textContent="←  Step to "+names[(i+4)%5];
    $("right").textContent="Step to "+names[(i+1)%5]+"  →";
  }
  function walk(delta) {
    const goal=(map+delta+5)%5;
    trail=trail.concat(goal).slice(-6);
    showPentagon(goal);
  }
  function showGrid(t) {
    stretch=t;
    drawGrid(t);
    const {digits,values}=Sums.doubling(point);
    const r=Math.floor(t), exact=Number.isInteger(t);
    const line=exact?`${digits}₂ × 2<sup>${r+3}</sup> = <b>${values[r]}</b>`:
      `${digits}₂ × 2<sup>${r+3}</sup> → ${digits}₂ × 2<sup>${r+4}</sup>`;
    const gap=Sums.miniature[r].gap;
    caption(line,exact?`Gap of ${gap} · Pick any solid point on the bottom row.`:"The same eight points stretch to twice the width.");
    const bar=$("stretch");
    bar.value=Math.round(t*100);
    fraction(bar);
    bar.setAttribute("aria-valuetext",exact?`${values[r]}, spacing ${gap}`:`From ${values[r]} to ${values[r+1]}`);
    $("halve").disabled=t===0;
    $("double").disabled=t===2;
  }
  function moveGrid(to) {
    cancelAnimationFrame(morph);
    if (Figure.reduced()) return showGrid(to);
    const from=stretch, start=performance.now();
    function tick(now) {
      const t=Math.max(0,Math.min(1,(now-start)/1150));
      showGrid(t===1?to:from+(to-from)*t*t*(3-2*t));
      if (t<1) morph=requestAnimationFrame(tick);
    }
    morph=requestAnimationFrame(tick);
  }
  function gridTools() {
    $("tools").innerHTML=`<div class="controls">${btn("play","play","Play")}
      <button id="halve" aria-label="Halve the grid">÷ 2</button>
      <input id="stretch" type="range" min="0" max="200" aria-label="Stretch the grid">
      <button id="double" aria-label="Double the grid">× 2</button></div>`;
    const next=()=>Math.min(2,Math.floor(stretch)+1);
    const prev=()=>Math.max(0,Math.ceil(stretch)-1);
    $("halve").onclick=()=>{stop();moveGrid(prev())};
    $("double").onclick=()=>{stop();moveGrid(next())};
    $("stretch").oninput=e=>{stop();showGrid(+e.target.value/100)};
    $("stretch").onkeydown=e=>{
      if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) return;
      e.preventDefault();stop();
      moveGrid(["ArrowLeft","ArrowDown"].includes(e.key)?prev():next());
    };
    $("play").onclick=()=>{
      if (timer) return stop();
      stop();
      if (stretch===2) showGrid(0);
      timer=setInterval(()=>stretch===2?stop():moveGrid(next()),1850);
      setPlaying();
      moveGrid(next());
    };
    drawGrid=Figure.showGrid(point);
    showGrid(stretch);
  }
  function showSpacing(e,ms=620) {
    exponent=e;
    const n=Sums.neighbourhood(e,probe);
    const label=Figure.offsetLabel;
    press("powers",e);
    Figure.showSpacing(n,ms);
    const a=label(n.lower), b=label(n.upper);
    const line=n.exact===n.value ? `<b>${label(probe)}</b> fits exactly in Float64` :
      n.tie ? `${label(probe)} is halfway between <b>${a}</b> and <b>${b}</b>` :
      `${label(probe)} is closer to <b>${n.value<n.exact?a:b}</b> than to ${n.value<n.exact?b:a}`;
    caption(line,"Tap or drag on the lower ruler.");
  }
  function spacingTools() {
    const {powers}=Sums;
    $("tools").innerHTML=`<div class="controls">${btn("play","play","Play")}
      <div id="powers" role="group" aria-label="Choose a power of two">
      ${powers.map(e=>`<button data-value="${e}" aria-label="2 to the power ${e}">2<sup>${e}</sup></button>`).join("")}
      </div></div>`;
    all("#powers button").forEach(b=>{
      b.onclick=()=>{stop();showSpacing(+b.dataset.value)};
      b.onkeydown=ev=>{
        if (!["ArrowLeft","ArrowRight"].includes(ev.key)) return;
        ev.preventDefault();
        const next=ev.key==="ArrowLeft"?b.previousElementSibling:b.nextElementSibling;
        if (next) { next.focus();next.click(); }
      };
    });
    let pausedAt;
    $("play").onclick=()=>{
      if (timer) { pausedAt=exponent;return stop(); }
      let i=pausedAt===exponent ? powers.indexOf(exponent) : 0;
      pausedAt=undefined;
      if (!i) showSpacing(powers[0],0);
      timer=setInterval(()=>{
        showSpacing(powers[++i]);
        if (i===powers.length-1) stop();
      },1700);
      setPlaying();
    };
  }
  function selectStep(i) {
    step=i;
    trace=evaluate(side,sample("lost"));
    press("compare",side);
    stepFigure=Figure.showRounding(side,i,trace);
    $("figTitle").textContent="Tree "+names[side]+" · "+expression(trees[side],["x",1,1,1]);
  }
  function paintStep(f) {
    progress=f;
    const {arrived,settled}=stepFigure.draw(f);
    const s=trace.steps[step], x=trace.exact-3n;
    const print=v=>Figure.small(v,x);
    const operand=v=>v>x?"("+print(v)+")":print(v);
    const sum=print(s.sum), value=print(s.value);
    const add=operand(s.a)+" + "+operand(s.b);
    const equation=add===sum?sum:`${add} = ${sum}`;
    let line=add, note="The two inputs meet at the blue ring.";
    if (settled) {
      line=s.error?`${sum} rounds to <b>${value}</b>`:
        add===sum?`<b>${value}</b> fits exactly`:`${add} = <b>${value}</b> exactly`;
      note=step===2?`Tree ${names[side]} · exact sum ${print(s.exact)} · total error ${Figure.signed(trace.error)}`:
        s.error?`One lost here. The next node receives ${value}.`:`No rounding error. This node returns ${value}.`;
      if (step===2 && !s.error && trace.error) note="B lost one in its left branch. The root adds no error.";
    } else if (arrived) {
      line=equation;
      note=s.tie?"Halfway between two Float64 values.":"This sum fits exactly.";
    }
    caption(line,note);
    const bar=$("time");
    bar.value=step*100+Math.floor(Math.max(0,f)*100);
    fraction(bar);
    $("timeValue").textContent=`${step+1} / 3`;
    bar.setAttribute("aria-valuetext",`Addition ${step+1} of 3. ${settled?"Returned "+value:arrived?"Sum "+sum:add}`);
    $("back").disabled=step===0;
    $("forward").disabled=step===2;
  }
  function runStep(allSteps,from=0) {
    tracing=true;
    setPlaying();
    const still=Figure.reduced(), epoch=performance.now();
    function tick(now) {
      const f=still?1:Math.min(1,from+Math.max(0,now-epoch)/2850);
      paintStep(f);
      if (f<1) morph=requestAnimationFrame(tick);
      else if (allSteps && step<2) {
        timer=setTimeout(()=>{
          timer=0;selectStep(step+1);runStep(true);
        },still?1750:850);
      } else stop();
    }
    tick(epoch);
  }
  function replay(i) {
    stop();selectStep(i);runStep(false);
  }
  function roundingTools() {
    transport(300,"Follow each addition");
    $("play").onclick=()=>{
      if (tracing) return stop();
      if (progress===1) {selectStep(step===2?0:step+1);runStep(true)}
      else runStep(true,progress);
    };
    $("back").onclick=()=>replay(Math.max(0,step-1));
    $("forward").onclick=()=>replay(Math.min(2,step+1));
    $("time").oninput=e=>{
      stop();
      const n=+e.target.value;
      const i=Math.max(0,Math.ceil(n/100)-1);
      if (i!==step) selectStep(i);
      paintStep(n/100-i);
    };
  }
  function showPaths(ms=0) {
    const data=resultsFor("exact",bits), i=stops.at(-1);
    Figure.showMap(i,data,stops,true,ms);
    $("precision").textContent=bits;
    $("bits").value=bits;fraction($("bits"));
    $("inputs").textContent=sample("exact",bits).join(",  ");
    $("total").textContent=`Exact sum = ${data[i].exact}. ${bits===53?"This is the precision of the Chapter 3 interpreter.":"Move the slider. The two large inputs grow with the precision. What stays the same?"}`;
    all("#routes button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.path===route));
    caption(stops.map(v=>names[v]+" "+Figure.signed(data[v].error)).join(" → "),
      "Signed errors · "+(route&&i===2?"Compare the other route.":"Step along an edge or select a tree."));
    $("left").textContent="←  Step to "+names[(i+4)%5];
    $("right").textContent="Step to "+names[(i+1)%5]+"  →";
  }
  function takeRoute(path) {
    stop();
    route=path;stops=[0];showPaths();
    const next=()=>{
      stops.push(names.indexOf(route[stops.length]));
      showPaths(600);
      if (stops.length===route.length) stop();
    };
    if (Figure.reduced()) {
      stops=[...path].map(c=>names.indexOf(c));
      showPaths();
    } else timer=setInterval(next,1000);
  }
  function movePath(i) {
    stop();route="";
    stops=stops.concat(i).slice(-5);showPaths(460);
  }
  function showLedger(i,ms=0) {
    ledger=i;
    const result=resultsFor("exact",bits)[i];
    Figure.showLedger(i,result,ms);
    caption("Exact sum · <b>"+result.value+"</b>",`a = 1, b = 5, c = M, d = M + 6 · ${bits} significant bits`);
    $("left").setAttribute("aria-pressed",i===0);
    $("right").setAttribute("aria-pressed",i===2);
  }
  function render(which,reset=false) {
    const former=scene;
    drag=null;
    scene=which;stop();
    $("figNo").textContent="0"+(which+1);
    $("figTitle").textContent=scene===4 && ruler?"Float64 spacing":titles[scene];
    all(".mast nav a").forEach((el,i,links)=>{
      if (i===Math.min(which,links.length-1)) el.setAttribute("aria-current","step");
      else el.removeAttribute("aria-current");
    });
    switch (scene) {
      case 0:
        player(9,"Evaluation step",()=>event,showCalls,1060);
        showCalls(reset?0:event,reset?0:480);break;
      case 1:
        $("tools").innerHTML='<div class="controls"><button id="from">Calls</button><input id="time" type="range" min="0" max="200" aria-label="Unfold Fibonacci"><button id="to">With x</button></div>';
        $("time").oninput=e=>{stop();showSum(+e.target.value/100)};
        $("from").onclick=()=>moveSum(0);
        $("to").onclick=()=>moveSum(2);
        if (former===0 && !reset) { showSum(0);moveSum(1); }
        else showSum(reset?1:phase);
        break;
      case 2:
        if (former===3) {turn=map;visited.add(turn);}
        if (reset) {turn=start;visited=new Set([start]);}
        pair("","",delta=>showTurn((turn+delta+5)%5));
        showTurn(turn);break;
      case 3:
        if (reset) {kind="small";map=start;observation="sum";}
        if (former===2) map=turn;
        trail=[map];
        pair("","",walk);showPentagon(map);break;
      case 4:
        if (!ruler) {
          if (reset) {point=3;stretch=0;}
          gridTools();break;
        }
        if (reset) {exponent=53;probe=1;}
        spacingTools();showSpacing(exponent,0);break;
      case 5:
        if (reset) side=0;
        roundingTools();
        selectStep(reset?0:step);
        if (reset || former===5 || Figure.reduced()) paintStep(1);
        else runStep(false,stepFigure.zoom?-.25:0);
        break;
      case 6:
        if (reset) {route="";stops=[0];bits=4;}
        pair("","",delta=>movePath((stops.at(-1)+delta+5)%5));showPaths();break;
      case 7:
        pair("A · All exact","C · Errors cancel",delta=>showLedger(delta<0?0:2,600));
        showLedger(reset?2:ledger,720);
    }
  }

  function activate(key,keyboard) {
    const [what,raw]=key.split("-");
    const which=Number(raw);
    if (what==="call") {
      const c=Sums.calls.find(call=>call.id===raw);
      stop(); showCalls(event===c.start?c.finish:c.start,470);
    } else if (what==="turn") showTurn(which);
    else if (what==="point") {
      point=which;
      drawGrid=Figure.showGrid(point);
      showGrid(stretch);
    }
    else if (what==="probe") {stop();probe=which-4;showSpacing(exponent,0)}
    else if (what==="step") replay(which);
    else if (what==="shape") {side=which;replay(step)}
    else if (what==="vertex") {
      if (scene===3) {trail=[which];showPentagon(which,0)}
      else {stop();route="";stops=[which];showPaths()}
    }
    if (keyboard) {
      const newKey=what==="turn"?"turn-"+((which+1)%5):key;
      document.querySelector('[data-key="'+newKey+'"]')?.focus({preventScroll:true});
    }
  }
  const art=$("art");
  art.addEventListener("keydown",e=>{
    const key=e.target.dataset.key;
    if (/^(point|probe)-/.test(key) && ["ArrowLeft","ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const next=e.key==="ArrowLeft"?e.target.previousElementSibling:e.target.nextElementSibling;
      if (next) activate(next.dataset.key,true);
    }
    if (key && (e.key==="Enter"||e.key===" ")) { e.preventDefault();activate(key,true); }
  });
  art.addEventListener("click",e=>{
    const key=e.target.closest("[data-key]")?.dataset.key;
    if(key) activate(key,false);
  });
  let drag;
  art.addEventListener("pointerdown",e=>{
    const tick=e.target.closest('[data-key^="probe-"]');
    if (tick) {
      art.setPointerCapture(e.pointerId);
      drag={ruler:true};
      activate(tick.dataset.key,false);
      return;
    }
    const handle=e.target.closest(".handle");
    if(!handle) return;
    handle.setPointerCapture(e.pointerId);
    drag={handle,x:e.clientX,y:e.clientY,target:Number(handle.dataset.key.split("-")[1]),amount:0};
  });
  art.addEventListener("pointermove",e=>{
    if (!drag) return;
    if (drag.ruler) {
      const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(art.getScreenCTM().inverse()).x;
      const d=Figure.nearestProbe(x);
      if (d!==probe) activate("probe-"+(d+4),false);
      return;
    }
    const {x,y,target}=drag;
    const d=Math.hypot(e.clientX-x,e.clientY-y);
    if (d<5 && !drag.preview) return;
    if (!drag.preview) drag.preview=Figure.previewRotation(turn,target);
    drag.amount=Math.min(1,d/Math.min(125,art.clientWidth*.25));
    drag.preview(drag.amount);
  });
  for (const ev of ["pointercancel","pointerup","lostpointercapture"]) {
    art.addEventListener(ev,()=>{
      const held=drag;
      drag=null;
      if (!held?.preview) return;
      showTurn(ev==="pointerup" && held.amount>=.45 ? held.target : turn,260);
    });
  }
  $("reset").onclick=()=>render(scene,true);
  // A text control can be visible just before its plate comes into view.
  // Synchronize even when the reader jumps there by tabbing.
  function ensure(which,numberLine=false) {
    if (scene!==which || (which===4 && numberLine!==ruler)) {
      ruler=numberLine;
      (ruler?$("float64"):sections[which]).scrollIntoView({behavior:"instant"});
      render(which);
    }
  }
  $("attach").onclick=()=>{ensure(1);moveSum(phase<1.5?2:1)};
  all("#scale button").forEach(b=>b.onclick=()=>{
    ensure(3);
    kind=b.dataset.value;trail=[map];showPentagon(map,0);
  });
  all("#observe button").forEach(b=>b.onclick=()=>{
    ensure(3);
    observation=b.dataset.value;
    showPentagon(map,0);
  });
  all("#compare button").forEach(b=>b.onclick=()=>{
    ensure(5);stop();side=+b.dataset.value;selectStep(0);runStep(true);
  });
  $("inherited").onclick=()=>{
    ensure(5);side=1;replay(2);
  };
  all("#routes button").forEach(b=>b.onclick=()=>{ensure(6);takeRoute(b.dataset.path)});
  function setBits(n) { ensure(6);bits=n;showPaths(); }
  $("bits").oninput=e=>setBits(+e.target.value);
  $("tiny").onclick=()=>setBits(4);
  $("binary").onclick=()=>setBits(53);

  const drawer=$("drawer");
  function reference(file,title) {
    if(document.documentElement.hasAttribute("data-portable")) return "";
    if(study) {
      if(file==="../03-interpreter.html") return '<a href="#ev-calls">Replay the interpreter</a>';
      file=file.replace(/^\.\//,"passage/").replace(/^\.\.\//,"");
    }
    return `<a href="${file}">${title}</a>`;
  }
  function open(title,body) {
    stop();
    $("panelTitle").textContent=title;
    $("panel").innerHTML=body;
    drawer.showModal();
    drawer.scrollTop=0;
  }
  $("close").onclick=()=>drawer.close();
  drawer.onclick=e=>{ if (e.target===drawer || e.target.closest("a")) drawer.close(); };
  function runSquare(i) {
    press("pair",i);
    const t=trees[i], inputs=sample("lost");
    // Top route: evaluate the joined tree in the integer model.
    // Bottom route: use the browser's binary64 addition on the two subtrees.
    const top=evaluate(i,inputs).value;
    const fold=n=>n.left ? fold(n.left)+fold(n.right) : Number(inputs[n.first]);
    const p=fold(t.left),q=fold(t.right);
    const print=n=>Figure.small(BigInt(n),inputs[0]);
    const show=n=>expression(n,["x",1,1,1]);
    $("square").innerHTML=`
      <div><small>Two trees</small>${show(t.left)} , ${show(t.right)}</div>
      <span>→</span>
      <div class="mid"><small>Join</small>${show(t)}</div>
      <span>↓</span><span></span><span>↓</span>
      <div class="mid"><small>Evaluate each</small>${print(p)} , ${print(q)}</div>
      <span>→</span>
      <div class="meet"><small>Both routes</small>${print(top)} = ${print(p+q)}</div>`;
  }
  $("algebra").onclick=()=>{
    open("A square that still commutes",`
      <p>Give me two trees. I can join them under a plus sign and run the interpreter. Or I can evaluate each tree first and add the two answers. Let <i>x</i> = 2<sup>53</sup>.</p>
      <div class="choice" id="pair">
        <button data-value="0">Build A</button><button data-value="3">Build D</button>
      </div>
      <div class="square" id="square" aria-live="polite"></div>
      <p>Change the tree. The answer changes. Yet the two routes around each square agree, even with rounding. That’s exactly how we defined evaluation.</p>
      <p>The pentagon asks a different question. May we forget all the parentheses? That would require associativity. Our square never asked for it.</p>
      ${reference("../free-algebra.html","Read the proof of the universal property")}`);
    all("#pair button").forEach(b=>b.onclick=()=>runSquare(+b.dataset.value));
    runSquare(0);
  };
  $("geometry").onclick=()=>open("Which ones survived?",`
    <p>With more leaves we can ask how many separate regions of exact answers there are. Begin with two large opposite numbers, <i>M</i> and −<i>M</i>. Take <i>M</i> = 2<sup>110</sup> in binary64.</p>
    <p class="formula">(M + (−M)) + 1 = 1<br>M + ((−M) + 1) = 0</p>
    <p>In the first tree the masks cancel. In the second the one disappears before they meet.</p>
    <p>Repeat that triple four times and insert −2 just after the first <i>M</i>. The exact sum is two. Among 208,012 trees, 18,478 give two. They form six separate regions under rotations that keep the answer exact.</p>
    <p>Why six? In this example each region remembers <em>which two</em> of the four ones survived. There are six ways to choose them.</p>
    ${reference("../../experiments/reassociation/README.md","Explore the proof and the experiment")}`);
  $("symmetry").onclick=()=>{
    ensure(4);
    const {digits,values}=Sums.doubling(point);
    open("What survives doubling?",`
      <p>Follow the orange point. In binary its significant digits are always ${digits}₂. Multiplying by two moves it to the same place in the next row.</p>
      <p class="formula">${values.join(" → ")}</p>
      <p>Imagine we can keep going in both directions, with no limit on the exponent. Start with the eight points in the interval from 1 up to, but excluding, 2.</p>
      <p class="formula">G = { 1 + k/8 &nbsp;|&nbsp; k = 0, …, 7 }</p>
      <p>Take every copy 2<sup>e</sup>G for integer <i>e</i>. Call their union <i>F</i>. Doubling shifts each row to the next. Halving brings it back. Together the rows satisfy</p>
      <p class="formula">2F = F.</p>
      <p>What if we shift every point by one instead? We have 16, but 17 is missing. Addition can take us off the grid. That’s where rounding comes in.</p>
      <p>Real <code>Float64</code> has a finite exponent range. This symmetry holds between its normal rows, with exceptions at the extremes.</p>`);
  };
  $("why53").onclick=()=>{
    ensure(4,true);
    const rows=[15,16,17,18].map(v=>{
      const binary=v.toString(2), exponent=binary.length-1;
      const digits=binary.slice(0,4);
      const extra=binary[4]==="1"?"1":"";
      return `<div><span>${v} =</span><span class="places">${digits[0]}.${digits.slice(1)}</span><span class="extra">${extra}</span><span>× 2<sup>${exponent}</sup></span></div>`;
    });
    open("Why 53?",`
      <p>Imagine a machine with room for four significant binary digits. The blue strip shows what fits. The exponent has its own space.</p>
      <div class="binary" role="img" aria-label="15, 16 and 18 fit in four significant bits. 17 in binary is 1.0001 times two to the fourth. Its final 1 needs a fifth place.">${rows.join("")}</div>
      <p>At 16 the exponent goes from 3 to 4. The last place in the strip doubles in value from one to two. To write 17 we need one more place.</p>
      <p>Of the 64 bits in <code>Float64</code>, one holds the sign, 11 hold the exponent and 52 hold the fraction. For numbers this size the leading 1 is understood. That gives us <strong>53 significant binary digits</strong>.</p>
      <p class="formula">1.000…000₂ × 2<sup>e</sup><br>1.000…001₂ × 2<sup>e</sup></p>
      <p>The last place is worth 2<sup>−52</sup> times 2<sup>e</sup>. At 2<sup>52</sup> that’s one. At 2<sup>53</sup> it’s two. Each time the exponent goes up by one, the gap doubles.</p>`);
  };
  $("why").onclick=()=>{
    ensure(6);
    const m=sample("exact",bits)[2];
    const [a,b,c]=resultsFor("exact",bits);
    open("Moving the gap",`
      <p>Four significant bits let us keep a leading one and three more binary digits. Near sixteen, we can write 1.000 × 2⁴ and 1.001 × 2⁴. Those numbers are 16 and 18. There’s no room for 17.</p>
      <p>Give us one more bit. Now we can store 17. But double the starting number to 32 and we’re back to a spacing of two.</p>
      <p class="formula">M = 2<sup>${bits}</sup> = ${m}</p>
      <p>That’s what the slider does. It keeps the leaves at 1, 5, <i>M</i>, <i>M</i> + 6. Above <i>M</i> the spacing is two. Above 2<i>M</i> it’s four.</p>
      <p>Take the first step in C. Adding the last two leaves gives 2<i>M</i> + 6. That sits exactly halfway between 2<i>M</i> + 4 and 2<i>M</i> + 8. The second has the even last bit.</p>
      <p class="formula">${c.steps[0].sum} → ${c.steps[0].value}</p>
      <p>B makes the same rounding decision. Adding 6 all at once rounds up again, giving ${b.value}. In C, adding 5 and then 1 loses a unit each time. We’re back at ${a.value}, exactly.</p>`);
  };
  document.addEventListener("bookmenuopen",stop);
  $("contents").onclick=()=>{
    open("In this passage",sections.map((s,i)=>`<a href="#${s.id}">0${i+1} 　${titles[i]}</a>`+
      (s.id==="spacing"?'<a href="#float64">05 　Float64 spacing</a>':"")).join("")+
      `<label><input type="checkbox" id="motion" ${Figure.reduced()?"checked":""}> Reduce motion</label>`);
    all("#panel a").forEach(a=>a.onclick=()=>drawer.close());
    $("motion").onchange=e=>{
      document.documentElement.classList.toggle("still",e.target.checked);
      render(scene);
    };
  };
  $("source").onclick=()=>{
    const v=[start,start,turn,map,null,side,stops.at(-1),ledger][scene];
    const orbit=scene===4 && !ruler?Sums.doubling(point):null;
    const n=scene===4 && ruler?Sums.neighbourhood(exponent,probe):null;
    const precision=scene>=6?bits:53;
    const k=scene>=6?"exact":scene===5?"lost":scene===3?kind:"small";
    const inputs=sample(k,precision);
    const branch=scene===3&&observation==="branch";
    const program=branch ? `if ${inputs[0]} &lt; ${expression(trees[v],inputs)} then 7 else 9;` : scene<2 ?
      "def fib(x)\n    if x &lt; 3 then 1\n    else fib(x-1) + fib(x-2);\n\n"+(scene===1&&phase>=1.5?"4 + ":"")+"fib(4);" :
      orbit ? orbit.source : n ? `${n.x} ${probe<0?"-":"+"} ${Math.abs(probe)};` : expression(trees[v],inputs)+";";
    const value=branch ? Sums.observe(inputs[0],evaluate(v,inputs).value) :
      scene<2 ? (scene===1&&phase>=1.5?7:3) : orbit ? orbit.values[2] : n ? n.value : evaluate(v,inputs).value;
    open("Run the expression",`<p>Kaleidoscope source for this figure.${scene===2||scene===1&&phase>=1.5?" Here x is 4.":""}</p>
      <pre id="snippet">${program}</pre>
      ${orbit?`<p>${orbit.values.join(" → ")}. Both doublings are exact at four bits and in Float64.</p>`:""}
      ${n?`<p>Exact integer · ${n.exact}</p>`:""}
      <p>Chapter 3 interpreter · <strong>${value}</strong></p>
      ${precision!==53?`<p>The interpreter uses binary64. The figure simulates ${precision} significant bits and gives ${evaluate(v,inputs,precision).value}.</p>`:""}
      <button id="copy" class="action">Copy program</button>
      <p>Run from the repository root after setup. Pass the program as a single quoted argument.</p>
      <pre>uv run --locked mojo run --fp-mode contract=off -I src examples/run.mojo '…'</pre>
      ${reference("../03-interpreter.html","Read Chapter 3")}
      ${reference("./README.md","How the figures are checked")}`);
    $("copy").onclick=async e=>{
      try {await navigator.clipboard.writeText($("snippet").textContent);e.target.textContent="Copied"}
      catch {const r=document.createRange(); r.selectNodeContents($("snippet"));window.getSelection().removeAllRanges();window.getSelection().addRange(r);e.target.textContent="Selected · copy with your keyboard"}
    };
  };

  function sync() {
    const mobile=getComputedStyle($("calls")).display==="contents" && getComputedStyle($("plate").parentElement).display==="flex";
    const top=mobile?$("plate").getBoundingClientRect().bottom:document.querySelector("header").offsetHeight;
    const line=top+(innerHeight-top)*(mobile?.27:.40);
    let index=0;
    for(let i=1;i<sections.length;i++) if(sections[i].getBoundingClientRect().top<=line) index=i;
    const numberLine=index===4 && $("float64").getBoundingClientRect().top<=line;
    if (index!==scene || numberLine!==ruler) {
      ruler=numberLine;
      render(index);
    }
    if(!study) $("progress").style.width=Math.max(0,Math.min(100,scrollY/(document.documentElement.scrollHeight-innerHeight)*100))+"%";
  }
  let pending=false;
  function queue() {
    if(!pending) requestAnimationFrame(()=>{pending=false;sync()});
    pending=true;
  }
  addEventListener("scroll",queue,{passive:true}); addEventListener("resize",queue);
  document.addEventListener("click",e=>{
    if (e.target.closest('a[href="#calls"]')) {
      e.preventDefault();
      history.replaceState(null,"",study?"#study":"#calls");
      if(study) study.scrollIntoView();
      else window.scrollTo(0,0);
    }
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  sync();
})();
