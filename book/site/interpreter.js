(() => {
  const $=id=>document.getElementById("ev-"+id);
  const still=()=>matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("still");
  const pauses=[];
  const pauseAll=()=>pauses.forEach(fn=>fn());
  const art=(width,height,label)=>`<div class="ev-paper"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"></svg></div>`;
  const text=(x,y,s,cls="",size=22)=>`<text x="${x}" y="${y}" class="${cls}" style="font-size:${size}px">${s}</text>`;
  const path=(d,cls="")=>`<path d="${d}" class="${cls}"/>`;
  const disc=(x,y,r,s,cls="")=>`<g class="ev-disc ${cls}"><circle cx="${x}" cy="${y}" r="${r}"/>${text(x,y,s,"",Math.min(30,r*.92))}</g>`;
  const box=(x,y,w,s,cls="",size=21)=>`<g class="ev-box ${cls}"><rect x="${x-w/2}" y="${y-23}" width="${w}" height="46" rx="10"/>${text(x,y,s,"",size)}</g>`;
  const head=(a,b)=>`<div class="ev-head"><span class="eyebrow">${a}</span><span>${b}</span></div>`;
  function mount(id,label,content) {
    const el=$(id);
    el.setAttribute("aria-label",label);
    el.innerHTML=content+'<figcaption aria-live="polite"><b></b><small></small></figcaption>';
    el.hidden=false;
    return el;
  }
  function say(el,title,note) {
    el.querySelector("figcaption b").textContent=title;
    el.querySelector("figcaption small").textContent=note;
  }
  function options(label,items) {
    return `<div class="ev-options" role="group" aria-label="${label}">${items.map((v,i)=>
      `<button aria-pressed="${i===0}">${v}</button>`).join("")}</div>`;
  }
  function bind(group,fn) {
    const buttons=[...group.children];
    const set=i=>buttons.forEach((b,k)=>b.setAttribute("aria-pressed",i===k));
    buttons.forEach((b,i)=>b.onclick=()=>{set(i);fn(i)});
    return set;
  }
  function flight(svg,d,value,hot=false) {
    if(still()) return;
    svg.insertAdjacentHTML("beforeend",`<g class="ev-flight">${path(d)}${disc(0,0,value===""?8:19,value,hot?"warm":"lit")}</g>`);
    const group=svg.lastElementChild;
    const track=group.firstElementChild;
    const frames=Array.from({length:25},(_,i)=>{
      const {x,y}=track.getPointAtLength(track.getTotalLength()*i/24);
      return {transform:`translate(${x}px,${y}px)`,opacity:i===24||!i?0:1};
    });
    group.lastElementChild.animate(frames,{duration:610,easing:"ease-in-out",fill:"both"});
  }

  // All the figures seek by event, even while an answer is in flight.
  function player(el,name,draw,delay=1120) {
    const row=document.createElement("div");
    row.className="ev-player";
    row.innerHTML=`<button class="ev-play"></button>
      <button aria-label="Previous step">←</button><button aria-label="Next step">→</button>
      <input type="range" min="0" step="1" aria-label="${name}"><output></output>
      <button aria-label="Rewind" title="Rewind">↺</button>`;
    el.append(row);
    const [play,prev,next,bar,out,reset]=row.children;
    const caption=el.querySelector("figcaption");
    let timer=0,i=0,max=0;
    function label() {
      const action=timer?"Pause":i===max?"Replay":"Play";
      play.title=action;
      play.setAttribute("aria-label",action+" · "+name);
      play.innerHTML=`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${timer?"M7 4h4v16H7zM14 4h4v16h-4z":"M7 4 20 12 7 20Z"}"/></svg>`;
      caption.setAttribute("aria-live",timer?"off":"polite");
    }
    function pause() {clearInterval(timer);timer=0;label()}
    function show(n,animate=false) {
      i=n;
      if(i===max) pause();
      bar.value=i;
      prev.disabled=!i;
      next.disabled=i===max;
      out.value=`${i+1} / ${max+1}`;
      label();
      draw(i,animate&&!still());
      bar.setAttribute("aria-valuetext",out.value+" · "+caption.firstChild.textContent);
    }
    function go(n,animate=false) {pause();show(n,animate)}
    function start() {
      pauseAll();
      const speed=typeof delay==="function"?delay():delay;
      timer=setInterval(()=>show(i+1,true),speed);
      show(i===max?0:i+1,true);
    }
    play.onclick=()=>timer?pause():start();
    bar.oninput=()=>go(+bar.value);
    bar.onpointerdown=pause;
    prev.onclick=()=>go(i-1);
    next.onclick=()=>go(i+1,true);
    reset.onclick=()=>go(0);
    pauses.push(pause);
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting&&timer) pause();
    });
    observer.observe(el);
    return {go,start,reset:(last,n=0)=>{max=last;bar.max=max;go(n)}};
  }

  function choice() {
    const el=mount("choice","Which branch should run?",`
      <div class="ev-example"><div><b>def</b> <span>forever(x) forever(x)</span>;</div>
      <div><b>if</b> 1 <b>then</b> 7 <b>else</b> <span>forever(0)</span>;</div></div>
      ${art(600,288,"The condition selects seven and leaves the recursive call untouched.")}
      ${options("How should we read the conditional?",["Run if","Visit every child","Missing name"])}`);
    const svg=el.querySelector("svg");
    const src=el.querySelectorAll(".ev-example span");
    let mode=0;
    const track=player(el,"Conditional", (i,animate)=>{
      const missing=mode===2, eager=mode===1, loop=eager&&i>2;
      const skipped=!eager&&!missing&&i>=2;
      src[0].parentElement.hidden=missing;
      src[1].textContent=missing?"missing(0)":"forever(0)";
      src[1].className=missing?"bad":skipped?"faded":"";
      const condition="M300 61C300 140 103 88 103 183";
      const answer="M300 61V183";
      const other="M300 61C300 140 497 88 497 183";
      const recur="M497 209C585 278 402 278 497 209";
      const hasResult=i===3&&!eager&&!missing;
      const stages=[
        ["Two branches. One decision.","The resolver finds forever. We haven’t entered it."],
        ["The condition returns 1.","A nonzero value means true. The middle child supplies the answer."],
        ["The chosen branch returns 7.","The recursive call stays on the page. We never enter it."],
        ["The whole expression returns 7.","Now try visiting every child. What would the parent have to wait for?"]
      ];
      svg.innerHTML=`<circle cx="300" cy="140" r="124" class="guide"/>
        ${path(condition,i>=1&&!missing?"":"guide")}${path(answer,i>=2&&!missing?"":"guide")}${path(other,loop||missing?"rust":"guide")}
        ${disc(300,61,39,hasResult?"7":"if",hasResult?"warm":missing?"":"lit")}
        ${text(103,127,"test","label",18)}${text(256,127,"then","label",18)}${text(497,127,"else","label",18)}
        ${disc(103,183,31,1,i===1?"lit":"")}
        ${disc(300,183,31,7,i>=2&&!missing?"warm":"")}
        ${box(497,183,162,src[1].textContent,loop||missing?"warm":skipped?"ghost":"")}
        ${loop?path(recur,"rust")+text(497,275,`call ${i-2} …`,"rust",18):
          text(497,242,missing?"unresolved":skipped?"skipped":"","","19")}`;
      if(animate) {
        if(i===1) flight(svg,condition,"");
        if(i===2) flight(svg,answer,"",true);
        if(hasResult) flight(svg,"M300 183V61",7,true);
        if(loop) flight(svg,i===3?other:recur,"",true);
      }
      if(missing) say(el,"Undefined function ‘missing’","The resolver checks both arms before execution. The error is at byte 17.");
      else if(loop) say(el,`forever(0) calls forever(0)`,i===6?
        "The illustration stops after four entries. No value has come back.":
        "The seven is ready. Reading every child would keep the parent waiting.");
      else if(eager) say(el,"Suppose we read every child.",["Start with the condition.","The condition returns 1.","We have 7. This strategy still asks for the last child."][i]);
      else say(el,...stages[i]);
    });
    bind(el.querySelector(".ev-options"),i=>{
      mode=i;
      el.querySelector(".ev-player").hidden=i===2;
      track.reset(i===1?6:3,i===1?6:3);
      if(i!==2&&!still()) track.start();
    });
    track.reset(3,3);
    if(!still()&&!location.hash) {
      const once=new IntersectionObserver(([entry])=>{
        if(!entry.isIntersecting)return;
        once.disconnect();
        if(!still()&&!document.hidden&&!document.querySelector("dialog[open]")) track.start();
      },{threshold:.55});
      once.observe(svg);
      for(const event of ["pointerdown","keydown"]) el.addEventListener(event,()=>once.disconnect(),{once:true});
    }
  }

  function slots() {
    const el=mount("slots","Resolve a name once",head("Resolution","Follow a name")+
      `<div id="ev-names"><b>def</b> <span>difference</span>(<span>x</span> <span>y</span>) <button>x</button> − <button>y</button>;<br>
      <button>difference</button>(10, 3);</div>`);
    const labels=["Parameter slot 0","Parameter slot 1","Function 0"];
    const notes=["#0 reads the first argument of the current call.","#1 reads the second argument of the current call.","#5 looks up the function. Its body begins at #2."];
    const names=[...el.querySelectorAll("button")],defs=[...el.querySelectorAll("#ev-names span")];
    function link(i) {
      names.forEach((b,k)=>b.setAttribute("aria-pressed",k===i));
      defs.forEach((s,k)=>s.classList.toggle("match",k===(i+1)%3));
      say(el,`${names[i].textContent} → ${labels[i]}`,notes[i]);
    }
    names.forEach((b,k)=>b.onclick=()=>link(k));
    link(0);
  }

  function environment() {
    const el=mount("environment","Evaluate subtraction in an environment",`
      <div id="ev-notation" role="group" aria-label="Inspect the equation">
        ⟦ <button aria-label="Expression x minus y">x − y</button> ⟧<sub><button aria-label="Environment">ρ</button></sub>
        = <button aria-label="Returned value">7</button>
      </div>${art(600,258,"Slot zero feeds x, slot one feeds y. The subtraction returns their difference.")}
      <div class="ev-values">${["x","y"].map((name,i)=>`<label>${name} = <output></output>
        <input type="range" aria-label="Value of ${name}" min="0" max="12" value="${i?3:10}"></label>`).join("")}</div>`);
    const svg=el.querySelector("svg"), fields=el.querySelectorAll("input");
    const tokens=el.querySelectorAll("#ev-notation button");
    const track=player(el,"Read the two slots",(i,animate)=>{
      const a=+fields[0].value,b=+fields[1].value;
      const fromX="M179 93C237 93 241 164 314 164";
      const fromY="M179 181C296 259 476 257 516 164";
      const toRoot="M314 164Q314 63 415 63Q516 63 516 164";
      svg.innerHTML=`<g class="${i===0?"quiet":""}">
        ${text(113,28,"ρ · slots","label",19)}
        ${box(113,93,155,`0   x ↦ ${a}`,i===1||i===2?"lit":"")}
        ${box(113,181,155,`1   y ↦ ${b}`,i===1||i===3?"lit":"")}</g>
        ${path(fromX,i===2?"":"guide")}${path(fromY,i===3?"":"guide")}
        ${path(toRoot)}
        ${disc(314,164,32,i>=2?a:"x",i===2?"lit":"")}
        ${disc(516,164,32,i>=3?b:"y",i===3?"lit":"")}
        ${disc(415,63,36,i===4?a-b:"−",i===4?"warm":"")}
        ${text(314,212,"#0","label",17)}${text(516,212,"#1","label",17)}${text(415,119,"#2","label",17)}`;
      if(animate) {
        if(i===2)flight(svg,fromX,a);
        if(i===3)flight(svg,fromY,b);
        if(i===4) {
          flight(svg,"M314 164Q314 63 415 63",a);
          flight(svg,"M516 164Q516 63 415 63",b);
        }
      }
      el.querySelectorAll("output").forEach((o,k)=>{if(k<2)o.value=fields[k].value});
      tokens[2].textContent=i===4?String(a-b):"?";
      tokens.forEach((b,k)=>b.setAttribute("aria-pressed",k===(i===4?2:i===0?0:1)));
      say(el,...[
        ["The expression e","The tree has two names and a subtraction. Choose ρ to supply the arguments."],
        ["The environment ρ",`The call supplies ${a} and ${b}. Their places in the list are fixed.`],
        [`x → slot 0 → ${a}`,"Read the left child first. Its value waits for the right child."],
        [`y → slot 1 → ${b}`,`Both values are ready. Subtract ${b} from ${a}.`],
        [`${a} − ${b} = ${a-b}`,"Change either argument, or select a part of the equation above."]
      ][i]);
    });
    tokens.forEach((b,k)=>b.onclick=()=>track.go([0,1,4][k],true));
    fields.forEach(field=>field.oninput=()=>track.go(4,true));
    track.reset(4,4);
  }

  function frames() {
    const el=mount("frames","Which x will the caller read?",
      head("Return to fib(3)","Which x?")+art(600,234,"Two invocations with separate slots for x.")+
      options("Predict x after the return",["x = 2","x = 3","Try again"]));
    const svg=el.querySelector("svg");
    const choose=bind(el.querySelector(".ev-options"),draw);
    function draw(i) {
      const right=i===1;
      svg.innerHTML=`${path("M108 76V171H195","guide")}
        ${path("M402 171Q531 171 531 76","rust")}
        ${box(108,54,142,"fib(3)","lit")}${box(268,54,134,right?"x = 3":"x = ?","")}
        ${text(465,54,right?"1 + fib(3−2)":"1 + fib(x−2)")}
        <g class="${right?"ghost":""}">${box(240,171,142,"fib(2)")}
        ${box(400,171,134,"x = 2",i===0?"lit":"")}</g>
        ${text(320,112,"returns 1","rust",19)}`;
      if(right)flight(svg,"M402 171Q531 171 531 76",1,true);
      say(el,...[
        ["Two belongs to the child.","It used that two to decide to return one. Which call still has work to do?"],
        ["Three was waiting for us.","The first call returned a one. Now the caller computes 3 − 2 and enters fib(1)."],
        ["The first child is about to return.","When we resume the addition, which x supplies the second argument?"]
      ][i]);
    }
    choose(-1);
    draw(2);
  }

  function calls() {
    const el=mount("calls","From one function body to many calls",`
      <div class="ev-tally"><label><span>fib(<output></output>)</span> <input type="range" min="1" max="10" value="3" aria-label="Fibonacci input"></label>
      <span></span></div><div class="ev-pair">
      <div>${head("Body","#13") + art(330,260,"The conditional, test, two branches and recursive calls.")}</div>
      <div>${head("Calls","x → result") + art(330,260,"Invocations in order of execution.")}</div></div>
      <div class="ev-stack"></div>`);
    const field=el.querySelector("input");
    const [body,tree]=el.querySelectorAll("svg");
    const stack=el.querySelector(".ev-stack");
    let trace;
    const track=player(el,"Fibonacci execution",(i,animate)=>{
      const {call:c,id,enter,value}=trace.steps[i];
      const {n,children}=c;
      const returning=id===13&&!enter;
      const active=returning?(children.length?12:3):id;
      const nodes=[
        [13,165,36,64,"if"],[2,46,130,81,"x < 3"],[3,139,130,49,"1"],
        [12,245,130,58,"+"],[7,115,224,115,"fib(x−1)"],[11,255,224,115,"fib(x−2)"]
      ];
      body.innerHTML=path("M165 36Q46 36 46 130M165 36L139 130M165 36Q245 36 245 130M245 130Q245 171 183 171T115 224M245 130L255 224","guide")+
        nodes.map(([k,x,y,w,s])=>{
          const on=k===active||k===7&&id===6||k===11&&id===10;
          return box(x,y,w,s,on?returning?"warm":"lit":"",18)+text(x,y-32,"#"+k,"label",13);
        }).join("");
      const r=Math.min(23,130/trace.leaves,101/trace.root.n+2);
      const pos=a=>[trace.leaves===1?165:32+a.column*266/(trace.leaves-1),
        36+a.depth*182/Math.max(1,trace.root.n-2)];
      const branch=(a,b)=>{
        const [x,y]=pos(a),[u,v]=pos(b);
        return `M${x} ${y}C${x} ${(y+v)/2} ${u} ${(y+v)/2} ${u} ${v}`;
      };
      const seen=trace.calls.filter(a=>a.start<=i);
      const count=seen.length;
      el.querySelector(".ev-tally > span").textContent=`${count} / ${trace.calls.length} entered`;
      tree.innerHTML=seen.slice(1).map(a=>path(branch(a.parent,a),a.finish<=i?"rust":"")).join("")+
        seen.map(a=>{
          const done=a.finish<=i;
          const [x,y]=pos(a);
          const tag=done?a.value:a.n;
          return disc(x,y,r,r>=10?tag:"",done?"warm":a===c?"lit":"")+
            (c===a?`<circle class="halo" cx="${x}" cy="${y}" r="${r+5}"/>`:"");
        }).join("");
      if(animate&&n<=6&&trace.root.n<=6) {
        if(enter&&c.parent)flight(tree,branch(c.parent,c),n);
        if(returning&&c.parent)flight(tree,branch(c,c.parent),value,true);
      }
      const chain=[];
      for(let a=c;a;a=a.parent)chain.unshift("fib("+a.n+")");
      stack.textContent=chain.join(" → ");
      tree.setAttribute("aria-label",chain.join(" calls ")+`. ${count} calls entered.`);
      const note={
        2:[`#2 · ${n} < 3 is ${value?"true":"false"}`,value?"Take the one at #3. Neither child will run.":"Take the sum at #12. Start with the left argument."],
        6:[`#6 · ${n} − 1 = ${value}`,"Pass this value to the left call at #7."],
        7:[`#7 · fib(${n-1}) returned ${value}`,`Back in fib(${n}), save ${value} and read x again.`],
        10:[`#10 · ${n} − 2 = ${value}`,"The caller still has its own x. Pass this argument to #11."],
        11:[`#11 · fib(${n-2}) returned ${value}`,"Both calls have returned. The addition can run."],
        13:enter?[`Enter #13 with x = ${n}`,c.parent?`Leave fib(${c.parent.n}) waiting and test the new argument.`:"Start a fresh environment. Blue shows the argument. Rust shows the result."]:
          [`fib(${n}) returns ${value}`,(children.length?`#12 adds ${children[0].value} + ${children[1].value}. `:"#3 supplies one. ")+
            (c.parent?`Resume fib(${c.parent.n}).`:"Replay or drag through the recorded calls.")]
      };
      say(el,...note[id]);
    },()=>trace.root.n<=5?1250:Math.max(65,32000/trace.steps.length));
    function reset() {
      trace=Execution.trace(+field.value);
      el.querySelector("output").value=field.value;
      track.reset(trace.steps.length-1,trace.steps.length-1);
    }
    field.oninput=reset;
    reset();
    // A link from any blue + in the opening map selects its actual
    // return, including the right environment when arguments repeat.
    const addition=Number(new URLSearchParams(location.search).get("addition"));
    if(location.hash==="#ev-calls"&&Number.isInteger(addition)&&addition>0) {
      const hit=fibonacciMap(Execution.trace(10)).additions[addition-1];
      if(hit) {
        field.value=10;
        reset();
        track.go(trace.calls[hit.id].finish);
      }
    }
  }

  function advance() {
    const el=mount("advance","Can the grouping change a decision?",
      options("Value of x",["4","2⁵²","2⁵³","2⁵³ + 2"])+
      art(600,348,"The additions and the numbers they can reach.")+
      options("Order of addition",["x + (1 + 1)","(x + 1) + 1"]));
    const svg=el.querySelector("svg");
    const [scale,shape]=el.querySelectorAll(".ev-options");
    let x=4n,group=true;
    const track=player(el,"Test the sum",(i,animate)=>{
      const {first,last,branch}=Execution.advance(x,group);
      const op=i===1?first:last;
      const offset=n=>n===x?"x":"x+"+(n-x);
      const near=n=>n<x?String(n):offset(n);
      const a=group?198:68,b=group?68:332;
      const wide=x>=2n**53n;
      const point=v=>74+113*Number(v-x);
      const onLine=i>=2||i===1&&!group;
      const reached=onLine?op.value:x;
      const color=i===3?"warm":"lit";
      svg.innerHTML=`${path(`M200 48L${b} 192M200 48L${a+65} 120L${a} 192M${a+65} 120L${a+130} 192`)}
        ${disc(68,192,25,"x")}${disc(200,192,25,1)}${disc(332,192,25,1)}
        ${box(a+65,120,78,i?near(first.value):"+",i===1?"warm":"")}
        ${box(200,48,94,i>=2?offset(last.value):"+",i===2?"warm":"")}
        ${text(474,59,"if x < sum","label",20)}
        ${box(474,121,151,i===3?`return ${branch}`:"?",i===3?color:"ghost")}
        ${text(474,191,`x = ${x===4n?"4":x===2n**52n?"2⁵²":x===2n**53n?"2⁵³":"2⁵³+2"}`,"label",19)}
        ${path("M46 276H554")}
        ${[0n,1n,2n,3n,4n].map(d=>{
          const p=point(x+d);
          return (wide&&d%2n?path(`M${p} 266v20`,"guide"):
            `<circle cx="${p}" cy="276" r="6" class="tick"/>`)+text(p,314,offset(x+d),wide&&d%2n?"quiet":"",19);
        }).join("")}
        <circle cx="${point(reached)}" cy="276" r="12" class="result"/>
        ${onLine&&op.error!==0n?path(`M${point(op.exact)} 272q${(point(reached)-point(op.exact))/2} -68 ${point(reached)-point(op.exact)} 0`,"rust")+
          text(point(op.exact),276,"×","rust",26):""}`;
      if(animate&&onLine&&i<3) {
        const src=point(group?x:op.a);
        flight(svg,`M${src} 276Q${point(op.exact)} 216 ${point(op.exact)} 276Q${point(op.exact)} 216 ${point(reached)} 276`,"",true);
      }
      if(!i)say(el,"Will the sum be larger than x?","The dots mark representable integers. Start with the lower addition.");
      else if(i===3)say(el,`x < ${offset(last.value)} is ${branch===7?"true":"false"} · return ${branch}`,
        `The stored sum is ${last.value.toLocaleString("en-US")}. Change the parentheses and compare.`);
      else say(el,`${near(op.a)} + ${near(op.b)} → ${near(op.value)}`,
        op.error===0n?"The exact result is representable.":`${offset(op.exact)} falls halfway. The even significand belongs to ${offset(op.value)}.`);
    },1550);
    const run=()=>{track.reset(3,3);if(!still())track.start()};
    bind(scale,k=>{x=[4n,2n**52n,2n**53n,2n**53n+2n][k];run()});
    bind(shape,k=>{group=!k;run()});
    track.reset(3,3);
  }

  function grid() {
    const el=mount("grid","One grid doubled, then a close look at the join",
      art(600,326,"") + options("Explore the spacing",["Double","x + 1","x + 2","x + 3"]));
    const svg=el.querySelector("svg");
    const [small,large]=Sums.miniature;
    // Same unit length in both rows. Each open endpoint starts a new row.
    const at=(row,k)=>44+(row.at(k)-row.start)*32;
    const indices=Array.from({length:small.count+1},(_,k)=>k);
    const point=(x,y,r,cls="tick")=>`<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
    const line=d=>path(d,"guide");
    const row=(g,y)=>path(`M44 ${y}H${at(g,g.count)}`)+indices.map(k=>{
      const x=at(g,k), end=k===g.count;
      return (end?`<circle cx="${x}" cy="${y}" r="7" fill="var(--paper)" stroke="var(--blue)" stroke-width="2"/>`:
        point(x,y,k===3?8:5,k===3?"result":"tick"))+
        text(x,y+(g===small?-25:27),g.at(k),end?"label":k===3?"rust":"",19);
    }).join("");
    const x=d=>218+82*d;
    const label=d=>d===0?"x":d>0?"x+"+d:"x−"+(-d);
    function draw(d) {
      const {value,x:start,tie}=Sums.neighbourhood(53,d);
      const stored=Number(value-start);
      const arrow=`M${x(d)} 248Q${(x(d)+x(stored))/2} 179 ${x(stored)} 248`;
      svg.innerHTML=indices.map(k=>line(`M${at(small,k)} 46L${at(large,k)} 126`)).join("")+
        text(493,39,"4 bits","label",23)+text(490,77,"11 × 2 → 22","rust",19)+
        row(small,46)+row(large,126)+
        text(108,199,"53 bits","label",23)+text(456,199,"x = 2⁵³","label",20)+
        path("M30 255H570")+
        [-2,-1,0,1,2,3,4].map(j=>{
          const px=x(j), gap=j===1||j===3;
          return (gap?line(`M${px} 239v32`):point(px,255,6))+
            text(px,285,label(j),gap?"label":"",23)+
            (j>=0&&!gap?text(px,310,j===2?"odd":"even","label",21):"");
        }).join("")+
        (tie?path(arrow,"rust")+text(x(d),254,"×","rust",30):"")+
        (d?point(x(stored),255,10,"result"):"");
      if(!still()) {
        if(tie) flight(svg,arrow,"",true);
        else if(!d) {
          for(const k of indices.slice(0,-1)) {
            svg.insertAdjacentHTML("beforeend",point(at(large,k),126,7,k===3?"result":"tick"));
            svg.lastElementChild.animate([{transform:`translate(${at(small,k)-at(large,k)}px,-80px)`},
              {transform:"translate(0,0)"}],{duration:960,easing:"ease-in-out"});
          }
        }
      }
      const note=["The orange point goes from 11 to 22. The gaps grow from one to two. Look just to the right of x below.",
        "Halfway. The last bit of x is zero. Try adding one to the returned value.",
        "Two ones together reach the next point exactly.",
        "Halfway again. This time the upper neighbour ends in zero."][d];
      const title=d?`x + ${d} → ${label(stored)}`:"Twice the length, still eight points";
      svg.setAttribute("aria-label",title+". "+note);
      say(el,title,note);
    }
    bind(el.querySelector(".ev-options"),draw);
    draw(0);
  }

  function squares() {
    const el=mount("squares","Interpretation and associativity",`
      ${options("Choose x for both squares",["x = 4","x = 2⁵³","x = 2⁵³ + 2"])}
      <div class="ev-pair">${["Read one tree","Regroup three numbers"].map(label=>
        `<div><strong>${label}</strong>${art(352,254,label)}</div>`).join("")}</div>`);
    const drawings=el.querySelectorAll("svg");
    let x=2n**53n;
    const track=player(el,"Compare both squares",(step,animate)=>{
      const grouped=Execution.advance(x,true);
      const moved=Execution.advance(x,false);
      const display=n=>x===4n?String(n):n===x?"x":`x+${n-x}`;
      // Join and read with native binary64. The lower route combines
      // the children in the independently rounded integer model.
      const top=BigInt(Number(x)+(1+1));
      const pair=`(${display(x)}, 2)`;
      const shape=x===4n?"4":"x";
      const routes=[
        [`(${shape}, 1+1)`,`${shape}+(1+1)`,pair,grouped.last.value,"join","read both","read"],
        [`(${shape}, 1, 1)`,pair,`(${display(moved.first.value)}, 1)`,moved.last.value,"last two","first two","add"]
      ];
      routes.forEach(([a,b,c,bottom,across,down,right],k)=>{
        const svg=drawings[k],same=top===bottom;
        const split=step===2&&!same;
        const acrossY=split?217:190;
        const label=(u,v,s)=>text(u,v,s,"label",15);
        const arrow=(d,orange=false,lit=true)=>path(d,lit?orange?"rust":"":"guide");
        const boxAt=(u,v,s,lit)=>box(u,v,132,s,lit?"":"ghost",19);
        svg.innerHTML=`${arrow("M148 48H199M190 42l9 6 -9 6",false,step>=1)}
          ${label(174,23,across)}
          ${arrow("M78 73V164M72 155l6 9 6 -9",true,step>=1)}
          ${label(131,118,down)}
          ${arrow(`M272 73V${split?141:164}m-6 -9l6 9 6 -9`,false,step===2)}
          ${label(309,110,right)}
          ${arrow(`M148 190Q182 190 198 ${acrossY}H217m-9 -6l9 6 -9 6`,true,step===2)}
          ${label(178,166,"add")}
          ${boxAt(78,48,a,true)}${boxAt(272,48,step?b:"?",step)}
          ${boxAt(78,190,step?c:"?",step)}
          ${step<2?boxAt(272,190,"?",false):
            same?box(272,190,100,display(top),"lit"):
            box(272,166,100,display(top),"lit")+box(272,217,100,display(bottom),"warm")}`;
        svg.setAttribute("aria-label",`${a}. ${step?`Across to ${b}, down to ${c}.`:""} ${step===2?
          `Blue gives ${display(top)}. Orange gives ${display(bottom)}.`:""}`);
        if(animate&&step===1) {
          flight(svg,"M145 48H206","");
          flight(svg,"M78 72V167","",true);
        }
        if(animate&&step===2) {
          flight(svg,`M272 72V${same?166:142}`,"");
          flight(svg,`M145 190Q182 190 198 ${acrossY}H222`,"",true);
        }
      });
      const mismatch=top!==moved.last.value;
      say(el,...[
        ["Where will the two paths meet?","Start with two trees on the left and three numbers on the right."],
        ["Watch the first addition.",`In the second square, blue has 1 + 1 = 2. Orange has ${shape} + 1 → ${display(moved.first.value)}.`],
        mismatch?["Only the second square breaks.",`In that square, blue reaches ${display(top)} and chooses ${grouped.branch}. Orange reaches ${display(moved.last.value)} and chooses ${moved.branch}.`]:
          ["Both pairs agree for this input.",x===4n?"All the sums are exact. Now change x to 2⁵³.":"On the orange route, the first addition rounds up. The second rounds down. Their errors cancel."]
      ][step]);
    },1700);
    const select=bind(el.querySelector(".ev-options"),i=>{
      x=[4n,2n**53n,2n**53n+2n][i];
      track.go(2);
      if(!still())track.start();
    });
    select(1);
    track.reset(2,2);
  }

  function factor() {
    const el=mount("factor","Can a single word determine an answer?",
      options("Value of x",["4","2⁵³","2⁵³ + 2"])+
      art(600,460,"Five trees with one word of leaves.")+
      options("Observation",["Show the sum","Run the if"]));
    const svg=el.querySelector("svg");
    const [scale,reading]=el.querySelectorAll(".ev-options");
    const row=i=>70+i*66;
    function glyph(tree,x,y) {
      if(!tree.left) return `<circle cx="${x}" cy="${y}" r="4" class="result"/>`;
      const draw=t=> {
        const u=x+19*((t.first+t.last)-(tree.first+tree.last))/2;
        return path(`M${x} ${y}L${u} ${y+14}`)+glyph(t,u,y+14);
      };
      return draw(tree.left)+draw(tree.right)+`<circle cx="${x}" cy="${y}" r="4" class="tick"/>`;
    }
    let kind="lost",test=false,previous=[];
    const select=bind(scale,i=>{kind=["small","lost","round"][i];draw(true)});
    bind(reading,i=>{test=!!i;draw(true)});
    function draw(animate) {
      const inputs=Sums.sample(kind), x=inputs[0];
      const answers=Sums.trees.map((_,i)=>{
        const n=Sums.evaluate(i,inputs).value;
        return test?Sums.observe(x,n):n;
      });
      const distinct=[...new Set(answers)];
      const y=n=>200+(distinct.indexOf(n)-(distinct.length-1)/2)*95;
      const label=n=>test||x===4n?String(n):n===x?"x":`x + ${n-x}`;
      const route=n=>`M206 421H484Q524 421 524 381V${y(n)+26}`;
      const direct=answers.map((n,i)=>`M192 ${row(i)}C316 ${row(i)} 315 ${y(n)} 448 ${y(n)}`);
      const single=distinct.length===1;
      const link=single?route(answers[0]):"M206 421H486";
      svg.innerHTML=text(123,20,"Trees","label",19)+text(524,20,test?"Branch":"Sum","label",19)+
        path("M37 70V390Q37 421 68 421H82M70 413L82 421L70 429")+
        Sums.trees.map((t,i)=>`${path(`M37 ${row(i)}H68`)}${text(85,row(i),Sums.names[i],"",18)}
          ${glyph(t,143,row(i)-20)}${path(direct[i])}${path(`M436 ${y(answers[i])-6}l12 6 -12 6`)}`).join("")+
        distinct.map(n=>box(524,y(n),138,label(n),single?"lit":"")).join("")+
        path(link,single?"":"rust missing")+
        (single?path("M516 236L524 225L532 236"):disc(524,421,25,"?","warm"))+
        box(144,421,124,"x 1 1 1")+text(144,381,"One word","label",18)+
        text(350,398,single?"forced":"no single answer",single?"label":"rust",18);
      if(animate&&!still()) {
        // Keep each tree fixed while its image moves to a new height.
        direct.forEach((d,i)=>{
          const curve=svg.querySelector(`path[d="${d}"]`);
          curve.animate([previous[i],d].map(p=>({d:`path("${p}")`})),
            {duration:440,easing:"ease-in-out"});
        });
        flight(svg,link,"",!single);
      }
      previous=direct;
      say(el,single?`One possible image · ${label(answers[0])}`:`One word, ${distinct.length} answers`,
        single?"Every tree gives this answer. The bottom arrow has no choice.":
          `Tree A gives ${label(answers[0])} and B gives ${label(answers[1])}. Where could the word go?`);
      svg.setAttribute("aria-label",answers.map((n,i)=>Sums.names[i]+" gives "+label(n)).join(". ")+". All have the same leaves.");
    }
    select(1);
    draw(false);
  }

  choice();
  slots();
  environment();
  frames();
  calls();
  advance();
  grid();
  squares();
  factor();
  document.addEventListener("bookmenuopen",pauseAll);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseAll()});
})();
