// Chapter 2. Every scene uses the same numbered trees. Screen positions
// belong to token occurrences so a rotation can change their node numbers.
(() => {
  const $=id=>document.getElementById(id);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const expressions=["(1 + 2) * 3","1 + (2 * 3)","x * x + 1","x * (x + 1)"];
  const trees=expressions.map(s=>Trees.parse(s));
  const symbol=s=>s==="*"?"×":s==="-"?"−":s;
  const caption=`<figcaption aria-live="polite"></figcaption>`;
  const say=(el,title,note)=>{
    const c=el.querySelector("figcaption");
    c.replaceChildren(document.createElement("b"),document.createElement("small"));
    c.firstChild.textContent=title;
    c.lastChild.textContent=note;
  };
  function mount(id,label,html) {
    const el=$(id);
    el.setAttribute("aria-label",label);
    el.innerHTML=html;
    el.hidden=false;
    return el;
  }
  function choices(name,items,selected) {
    return `<div class="pt-choices" role="group" aria-label="${name}">${items.map((s,i)=>
      `<button aria-pressed="${i===selected}">${s}</button>`).join("")}</div>`;
  }
  function wire(group,select) {
    const buttons=[...group.children];
    function set(i) {
      buttons.forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
    }
    buttons.forEach((b,i)=>b.onclick=()=>{set(i);select(i)});
    return set;
  }
  const plate=`<div class="pt-paper"><svg viewBox="0 0 560 300" role="group"></svg></div>`;
  const descending=(t,id)=>{
    const n=t.nodes[id];
    return [id,...n.children.flatMap(child=>descending(t,child))];
  };
  const order=t=>[...t.nodes].sort((a,b)=>a.at-b.at);
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const mix=(a,b,u)=>a+(b-a)*u;
  function locationFor(t,k) {
    const left=t.nodes[t.root].children[0]===2;
    const [x,y]=[[60,242],[150,142],[280,242],[280,43],[410,142]][left?k:4-k];
    return [left?x:560-x,y];
  }
  // Build the SVG once so animating a tree never steals keyboard focus.
  function diagram(svg,label) {
    svg.setAttribute("aria-label",label);
    svg.innerHTML=`<g class="pt-compass">
      <circle cx="280" cy="146" r="105"/><circle cx="280" cy="146" r="137"/>
      <path d="M20 142H540M280 8V286M40 242H520"/>
      </g><g class="pt-edges"></g>${[0,1,2,3,4].map(k=>
      `<g data-k="${k}" class="pt-node">
        <circle class="pt-shadow" cx="3" cy="4" r="29"/>
        <circle class="pt-face" r="29"/>
        <text class="pt-glyph" y="1"></text>
        <text class="pt-index" x="0" y="49"></text></g>`).join("")}`;
    const parts=[...svg.querySelectorAll(".pt-node")];
    const edges=svg.querySelector(".pt-edges");
    function draw(t,settings={}) {
      const {points,selected,visible=5,numbered=false,values,highlight}=settings;
      const ns=order(t);
      const positions=[];
      const focus=selected==null?null:descending(t,selected);
      ns.forEach((n,k)=>{
        const g=parts[k], [x,y]=points?.[k]??locationFor(t,k);
        positions[n.id]=[x,y];
        g.setAttribute("transform",`translate(${x} ${y})`);
        g.dataset.node=n.id;
        g.classList.toggle("pt-muted",n.id>=visible || (focus&&!focus.includes(n.id)));
        g.classList.toggle("pt-active",selected===n.id);
        g.classList.toggle("pt-warm",highlight===k);
        g.classList.toggle("pt-op",!!n.children.length);
        const value=values?.[n.id]??symbol(n.text);
        g.querySelector(".pt-glyph").textContent=value;
        g.querySelector(".pt-index").textContent=numbered&&n.id<visible?"#"+n.id:"";
        if(g.hasAttribute("role")) g.setAttribute("aria-label",`Node ${n.id}, ${symbol(n.text)}`);
      });
      edges.innerHTML=t.nodes.map(n=>n.children.map(child=>{
        const [x,y]=positions[n.id],[a,b]=positions[child];
        const dim=n.id>=visible || (focus&&!focus.includes(n.id));
        return `<path class="${dim?"pt-muted":""}" d="M${x} ${y}C${x} ${mix(y,b,.46)} ${a} ${mix(y,b,.54)} ${a} ${b}"/>`;
      }).join("")).join("");
    }
    function enable(k,handler) {
      const g=parts[k];
      g.setAttribute("role","button");
      g.setAttribute("tabindex",0);
      g.onclick=handler;
      g.onkeydown=e=>{
        if(e.key==="Enter" || e.key===" ") {e.preventDefault();handler()}
      };
    }
    return {draw,parts,edges,enable};
  }

  // Shared controls for stepping through discrete parser and fold events.
  const pauses=[];
  function timeline(el,title,draw,delay=1080) {
    const controls=document.createElement("div");
    controls.className="pt-controls";
    controls.innerHTML=`<button class="pt-play"></button>
      <button aria-label="Previous step">←</button><button aria-label="Next step">→</button>
      <input type="range" min="0" step="1" aria-label="${title}"><output></output>`;
    el.append(controls);
    const [play,back,next,range,counter]=controls.children;
    let timer,stop,index;
    function label() {
      play.setAttribute("aria-label",timer?"Pause":index===stop?"Replay":"Play");
      play.innerHTML=`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="${timer?"M6 4h4v16H6zM14 4h4v16h-4z":"M7 4 20 12 7 20Z"}"/></svg>`;
    }
    function pause() {
      clearInterval(timer);timer=null;label();
    }
    pauses.push(pause);
    function show(i) {
      index=i;
      range.value=i;
      counter.value=`${i} / ${stop}`;
      back.disabled=!i;
      next.disabled=i===stop;
      if(i===stop) pause();
      label();
      draw(i);
    }
    function go(i) {pause();show(i)}
    function start() {
      pauses.forEach(fn=>fn());
      timer=setInterval(()=>show(index+1),delay);
      show(index===stop?0:index+1);
    }
    play.onclick=()=>timer?pause():start();
    back.onclick=()=>go(index-1);
    next.onclick=()=>go(index+1);
    range.oninput=()=>go(+range.value);
    return {pause,go,start,reset:(max,i=0)=>{range.max=stop=max;go(i)}};
  }

  let active=1;
  const observers=[];
  function chooseTree(which) {
    active=which;
    observers.forEach(update=>update(which));
  }

  function opening() {
    const el=mount("grouping","Two trees from five tokens",`
      <div class="pt-bar"><span class="eyebrow">Five tokens <i></i> Two trees</span>
        <button id="pt-replay">↻ &nbsp;Assemble</button></div>
      ${plate}
      <div class="pt-between">${caption}${choices("Which operation goes first?",["+ first","× first"],1)}</div>
      <form class="pt-input">
        <label for="pt-source">Try parentheses</label>
        <input id="pt-source" maxlength="34" value="1 + 2 * 3" spellcheck="false" autocomplete="off">
        <button>Build tree →</button>
      </form><div class="pt-error" role="alert"></div>`);
    const svg=el.querySelector("svg"), d=diagram(svg,"Move the two left or right to change the grouping");
    const input=$("pt-source");
    const set=wire(el.querySelector(".pt-choices"),i=>group(i));
    const two=d.parts[2];
    const svgPoint=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let animation, intro, drag, positions;
    function cancel() {
      clearTimeout(intro);
      cancelAnimationFrame(animation);
    }
    pauses.push(cancel);
    function show(which,points,alpha=1) {
      positions=points;
      d.draw(trees[which],{points,highlight:2});
      d.edges.style.opacity=alpha;
      two.setAttribute("aria-label","Move 2 between addition and multiplication with the arrow keys");
      d.parts[1].setAttribute("aria-label","Group the addition first");
      d.parts[3].setAttribute("aria-label","Group the multiplication first");
    }
    function group(which,assemble=false,typed=false) {
      cancel();
      const t=trees[which], to=order(t).map((_,k)=>locationFor(t,k));
      const from=assemble?to.map((_,k)=>[72+104*k,242]):positions;
      if(!typed) input.value=expressions[which];
      input.removeAttribute("aria-invalid");
      el.querySelector(".pt-error").textContent="";
      set(which);
      chooseTree(which);
      say(el,`${expressions[which].replace("*","×")} = ${Trees.read(t,"evaluate")}`,
        "Drag the 2 left or right, or select an operator.");
      if(!from || reduced.matches) return show(which,to);
      const start=performance.now(), ns=order(t);
      function tick(now) {
        const p=clamp((now-start)/(assemble?1550:500));
        const points=to.map(([x,y],k)=>{
          const u=assemble?smooth((p-.125*ns[k].id)*2):smooth(p);
          return [mix(from[k][0],x,u),mix(from[k][1],y,u)];
        });
        show(which,points,assemble?smooth((p-.48)*2):1);
        if(p<1) animation=requestAnimationFrame(tick);
      }
      show(which,from,assemble?0:1);
      animation=requestAnimationFrame(tick);
    }
    d.enable(1,()=>group(0));
    d.enable(3,()=>group(1));
    d.enable(2,()=>{});
    two.onkeydown=e=>{
      if(!["ArrowLeft","ArrowRight","Enter"," "].includes(e.key))return;
      e.preventDefault();
      group(e.key==="ArrowLeft"?0:e.key==="ArrowRight"?1:1-active);
    };
    two.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      cancel();
      drag={x:svgPoint(e).x,side:active};
      two.setPointerCapture(e.pointerId);
    };
    two.onpointermove=e=>{
      if(!drag || !two.hasPointerCapture(e.pointerId))return;
      const dx=svgPoint(e).x-drag.x;
      drag.side=Math.abs(dx)<12?active:Number(dx>0);
      const points=positions.slice();
      points[2]=[280+Math.max(-130,Math.min(130,dx)),242-Math.min(66,Math.abs(dx)*.48)];
      show(active,points);
      d.parts[drag.side?3:1].classList.add("pt-active");
    };
    two.onlostpointercapture=()=>{if(drag){const side=drag.side;drag=null;group(side)}};
    $("pt-replay").onclick=()=>group(active,true,true);
    input.onfocus=cancel;
    el.querySelector("form").onsubmit=e=>{
      e.preventDefault();
      try {
        const source=input.value;
        if(source.replace(/[()\s]/g,"")!=="1+2*3") throw Error("Keep 1 + 2 * 3 in order and change only the parentheses.");
        const t=Trees.parse(source);
        group(t.nodes[t.root].text==="+"?1:0,true,true);
      } catch(error) {
        input.setAttribute("aria-invalid","true");
        el.querySelector(".pt-error").textContent=error.message;
      }
    };
    group(1,false,true);
    if(!reduced.matches && !location.hash && !document.hidden) {
      show(1,[0,1,2,3,4].map(k=>[72+104*k,242]),0);
      intro=setTimeout(()=>group(1,true,true),380);
    }
    return group;
  }

  function numbering(group) {
    const el=mount("numbering","A numbered syntax tree and its list",`
      <div class="pt-bar"><span class="eyebrow">Postorder</span>${choices("Group first",["+ first","× first"],active)}</div>
      <div class="pt-split">${plate}<div id="pt-rows"></div></div>${caption}`);
    const d=diagram(el.querySelector("svg"),"Inspect an expression or its children");
    const rows=$("pt-rows");
    let t;
    const steps=timeline(el,"Expressions appended",count=>{
      const id=count-1;
      d.draw(t,{visible:count,numbered:true});
      if(count) d.parts.find(g=>+g.dataset.node===id).classList.add("pt-active");
      [...rows.children].forEach((row,k)=>{
        row.classList.toggle("pt-pending",k>=count);
        row.classList.toggle("pt-selected",k===id);
      });
      if(!count) say(el,"The list starts empty.","Each child gets a number before its parent.");
      else say(el,`#${id} = ${Trees.row(t.nodes[id])}`,
        count===5?"The root comes last. Select any row or node to inspect it.":`Append expression #${id}. Its position is its name.`);
    });
    function pick(id) {
      steps.go(5);
      d.draw(t,{selected:id,numbered:true});
      const ids=descending(t,id);
      [...rows.children].forEach((row,k)=>{
        row.classList.toggle("pt-selected",id===k);
        row.classList.toggle("pt-pending",!ids.includes(k));
      });
      const n=t.nodes[id];
      say(el,`#${id} = ${Trees.row(n)}`,n.children.length?
        `Both child numbers are smaller than ${id}. Select either reference to follow it.`:
        "This leaf needs no earlier expression.");
    }
    d.parts.forEach((g,k)=>d.enable(k,()=>pick(+g.dataset.node)));
    const set=wire(el.querySelector(".pt-choices"),group);
    observers.push(i=>{
      t=trees[i];set(i);
      rows.innerHTML=t.nodes.map(n=>`<div><button aria-label="Inspect node ${n.id}">#${n.id}</button> = ${Trees.row(n).replace(/#(\d+)/g,'<button aria-label="Follow child $1">#$1</button>')}</div>`).join("");
      steps.reset(5,5);
    });
    rows.onclick=e=>{
      const b=e.target.closest("button")??e.target.closest("#pt-rows > div")?.firstElementChild;
      if(b) pick(+b.textContent.slice(1));
    };
    observers.at(-1)(active);
  }

  function climb() {
    const el=mount("climbing","Follow the recursive parser",`
      <div class="pt-bar">${choices("Parser input",["1 + 2 * 3","8 − 3 − 2"],0)}
        <label><input type="checkbox" checked id="pt-plus"> Keep <code>+ 1</code></label></div>
      <div id="pt-tape" aria-label="Tokens"></div>
      <div class="pt-split">${plate}<div class="pt-stack"></div></div>
      ${caption}`);
    const d=diagram(el.querySelector("svg"),"Expressions built so far");
    const stack=el.querySelector(".pt-stack");
    let sample=0,t;
    const timelineView=timeline(el,"Precedence climbing",i=>{
      const s=t.steps[i],min=s.stack.at(-1),n=t.nodes[s.id];
      const done=i===t.steps.length-1;
      d.draw(t,{numbered:true,visible:s.count,selected:s.id});
      $("pt-tape").innerHTML=t.tokens.slice(0,-1).map((v,k)=>`<span class="${k===s.pos?"pt-now":k<s.pos?"pt-taken":""}">${symbol(v)}</span>`).join("");
      stack.innerHTML='<div class="eyebrow">Active calls</div>'+s.stack.map(value=>`<div>expression(${value})</div>`).join("");
      const op=symbol(t.tokens[s.pos]);
      const notes={
        enter:[`Minimum ${min}`,"Start by reading one primary expression."],
        take:[`Take ${op}  ·  ${s.power} ≥ ${min}`,`Ask expression(${s.next}) for the right operand.`],
        stop:[`Leave ${op}  ·  ${s.power} < ${min}`,"The caller will get this operator. Return the left side."],
        return:[`Return #${s.id}`,`Leave “${op}” where it is. Go back one level.`]
      };
      if(done) say(el,`${Trees.read(t,"print")} = ${Trees.read(t,"evaluate")}`,
        $("pt-plus").checked?"The root is ready. The caller can now take the semicolon.":"Experiment only. Equal precedence is now allowed on the right.");
      else if(n && s.action==="append") say(el,`Append #${n.id} = ${Trees.row(n)}`,n.children.length?"Both operands are ready. Join them here.":"This number is a complete expression.");
      else say(el,...notes[s.action]);
    });
    function change() {
      t=Trees.parse(sample?"8-3-2":"1+2*3",Number($("pt-plus").checked));
      timelineView.reset(t.steps.length-1,t.steps.findIndex(s=>s.pos===3 && ["stop","take"].includes(s.action)));
    }
    wire(el.querySelector(".pt-choices"),i=>{sample=i;change()});
    $("pt-plus").onchange=change;
    change();
  }

  function recursion() {
    const el=mount("recursion","One argument and one function name",`
      <div class="pt-bar"><span class="eyebrow">Call sites</span>${choices("Inspect a call",["#7","#11","#15"],0)}</div>
      <div class="pt-paper"><svg viewBox="0 0 540 232" role="img" aria-label="Solid edge to the argument. Dashed lookup to the definition.">
        <path d="M122 72V154" stroke="var(--blue)" stroke-width="2" fill="none"/>
        <path d="M199 48C300 48 233 178 347 178" fill="none" stroke="var(--hot)" stroke-width="2" stroke-dasharray="5 5" id="pt-lookup"/>
        <g class="pt-call"><rect x="41" y="22" width="162" height="51" rx="24"/><text x="122" y="48"></text>
        <rect x="16" y="153" width="212" height="51" rx="8"/><text x="122" y="179"></text></g>
        <text x="64" y="110" class="pt-tag">child</text>
        <text x="352" y="88" class="pt-tag">look up fib</text>
        <g class="pt-body"><rect x="331" y="153" width="192" height="51" rx="8"/><text x="427" y="179">def fib → #13</text></g>
      </svg></div>${caption}`);
    const labels=el.querySelectorAll(".pt-call text");
    function change(i) {
      const id=[7,11,15][i],arg=id-1;
      labels[0].textContent=Exhibit.tree[id].replace(" = "," ");
      labels[1].textContent=Exhibit.tree[arg];
      say(el,Exhibit.tree[13],`#${id} has one child, #${arg}. The resolver later links fib to function ${Exhibit.targets[id]}.`);
      if(!reduced.matches) $("pt-lookup").animate([{strokeDashoffset:60},{strokeDashoffset:0}],{duration:900});
    }
    wire(el.querySelector(".pt-choices"),change);
    change(0);
  }

  const group=opening();
  numbering(group);
  climb();
  recursion();
  document.addEventListener("visibilitychange",()=>{if(document.hidden) pauses.forEach(fn=>fn())});
  document.addEventListener("bookmenuopen",()=>pauses.forEach(fn=>fn()));
})();
