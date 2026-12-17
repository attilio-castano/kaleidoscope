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
      const action=timer?"Pause":index===stop?"Replay":"Play";
      play.setAttribute("aria-label",action+" · "+title);
      play.title=action+" · "+title;
      play.innerHTML=`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="${timer?"M6 4h4v16H6zM14 4h4v16h-4z":"M7 4 20 12 7 20Z"}"/></svg>`;
    }
    function pause() {
      clearInterval(timer);timer=null;label();
    }
    pauses.push(pause);
    function show(i) {
      const forward=i===index+1;
      index=i;
      range.value=i;
      counter.value=`${i} / ${stop}`;
      back.disabled=!i;
      next.disabled=i===stop;
      if(i===stop) pause();
      label();
      draw(i,forward);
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
    pauses.push(()=>{
      cancel();
      svg.querySelector(".pt-brackets")?.remove();
      show(active,order(trees[active]).map((_,k)=>locationFor(trees[active],k)));
    });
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
      svg.querySelector(".pt-brackets")?.remove();
      if(!from || reduced.matches) return show(which,to);
      const start=performance.now(), ns=order(t);
      const brackets=document.createElementNS("http://www.w3.org/2000/svg","g");
      if(assemble) {
        // The parentheses guide construction but get no expression numbers.
        brackets.setAttribute("class","pt-brackets");
        let before=0;
        for(const c of input.value.replace(/\s/g,"")) {
          if(c==="(" || c===")") {
            const mark=document.createElementNS(svg.namespaceURI,"text");
            mark.setAttribute("x",24+before*102);
            mark.setAttribute("y",241);
            mark.textContent=c;
            brackets.append(mark);
          } else before++;
        }
        svg.append(brackets);
      }
      function tick(now) {
        const p=clamp((now-start)/(assemble?1550:500));
        const points=to.map(([x,y],k)=>{
          const u=assemble?smooth((p-.125*ns[k].id)*2):smooth(p);
          return [mix(from[k][0],x,u),mix(from[k][1],y,u)];
        });
        brackets.style.opacity=1-smooth((p-.3)*2);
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
    $("pt-replay").onclick=()=>el.querySelector("form").requestSubmit();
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
    const steps=timeline(el,"Expressions appended",(count,forward)=>{
      const id=count-1;
      d.draw(t,{visible:count,numbered:true});
      if(count) d.parts.find(g=>+g.dataset.node===id).classList.add("pt-active");
      [...rows.children].forEach((row,k)=>{
        row.classList.toggle("pt-pending",k>=count);
        row.classList.toggle("pt-selected",k===id);
        row.classList.toggle("pt-unbuilt",k>=count);
        row.inert=k>=count;
      });
      if(count && forward && !reduced.matches) {
        const node=d.parts.find(g=>+g.dataset.node===id).querySelector(".pt-index");
        const target=rows.children[id].firstElementChild;
        const a=node.getBoundingClientRect(),b=target.getBoundingClientRect();
        // Let the newly assigned number land on its row.
        target.animate([
          {transform:`translate(${a.left-b.left+(a.width-b.width)/2}px,${a.top-b.top+(a.height-b.height)/2}px)`,color:"var(--hot)"},
          {transform:"translate(0,0)"}
        ],{duration:610,easing:"cubic-bezier(.36,0,.12,1)"});
      }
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
      <div id="pt-threshold"><span>Minimum</span><div>
        <span>1 &nbsp; &lt;</span><span>2 &nbsp; + −</span><span>3 &nbsp; × ÷</span><span>4 &nbsp; ∅</span>
      </div></div>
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
      const level=$("pt-threshold").lastElementChild;
      level.style.setProperty("--level",min-1);
      [...level.children].forEach((cell,j)=>cell.classList.toggle("pt-allowed",j+1>=min));
      const op=symbol(t.tokens[s.pos]);
      const notes={
        enter:[`Minimum ${min}`,min===4?"Read a primary. No operator reaches precedence four.":"Start by reading one primary expression."],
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

  function operand() {
    const el=mount("operand","An unfinished multiplication",`
      <div class="pt-bar"><span class="eyebrow">expression(4)</span>
      <button aria-pressed="false">Supply x</button></div>
      <div class="pt-paper"><div class="pt-fragment"></div></div>${caption}`);
    const button=el.querySelector("button");
    function change(filled) {
      const prefix="def square(x) ",body=filled?"x * x;":"x * ;";
      button.setAttribute("aria-pressed",filled);
      button.textContent=filled?"Remove x":"Supply x";
      el.querySelector(".pt-fragment").innerHTML=prefix+'x * <span>'+(filled?"x":";")+'</span>'+(filled?";":"");
      try {
        const t=Trees.parse(body);
        say(el,`#${t.root} = ${Trees.row(t.nodes[t.root])}`,"The right operand is ready. Leave the semicolon for the definition.");
      } catch(error) {
        say(el,`Byte ${prefix.length+body.indexOf(";")} · ${error.message}`,"A semicolon can end a definition. It can’t begin an expression.");
      }
    }
    button.onclick=()=>change(button.getAttribute("aria-pressed")!=="true");
    change(false);
  }

  // Two views of one fold. Changing the assignment or the interpretation
  // updates the parent and its local commuting square together.
  function mathematics() {
    const modes=["evaluate","print","count","rebuild"];
    let which=active, mode="evaluate", x=2, atRoot=true, changed=false;
    const tree=()=>trees[which];
    const parent=()=>atRoot?tree().root:tree().nodes.find(n=>n.children.length).id;
    const rule=op=>({
      evaluate:`a ${symbol(op)} b`,count:"1 + a + b",
      print:`print (a ${op} b)`,rebuild:`join with ${symbol(op)}`
    })[mode];
    function settings() {
      return `<div class="pt-bar">
        <select aria-label="Choose a tree">${expressions.map((s,i)=>`<option value="${i}">${s}</option>`).join("")}</select>
        <label class="pt-value">x = <output>2</output><input type="range" min="0" max="5" step="1" value="2" aria-label="Value of x"></label>
        <span class="eyebrow">Arithmetic</span>
      </div>
      ${choices("Interpretation",["Evaluate","Print","Count","Rebuild"],0)}`;
    }
    const readings=mount("readings","Read the same tree four ways",`${settings()}${plate}${caption}
      <div class="pt-inspect"><span>Pick either operator to inspect its rule.</span>
      <a href="#the-universal-property">Open its square ↓</a></div>`);
    const square=mount("square","Two routes around the interpretation square",`${settings()}
      <div class="pt-paper"><svg viewBox="0 0 620 398" role="img"></svg></div>
      <div class="pt-local">${choices("Which node?",["Root","Inner node"],0)}
        <button id="pt-change" aria-pressed="false">Change the parent</button></div>
      ${caption}`);
    const svg=readings.querySelector("svg");
    const view=diagram(svg,"A bottom-up reading. Select a binary node.");
    const diagramSvg=square.querySelector("svg");
    const detail=document.createElementNS("http://www.w3.org/2000/svg","g");
    svg.append(detail);
    detail.setAttribute("class","pt-answers");
    const value=(id,m=mode)=>Trees.read(tree(),m,x,id);
    const showValue=v=>typeof v==="object"?
      (v.left?`(${showValue(v.left)} ${symbol(v.text)} ${showValue(v.right)})`:v.text):String(v);
    const description={
      evaluate:"Each operator combines two values.",
      print:"Keep every pair of parentheses. The printer preserves the shape.",
      count:"Leaves contribute zero. Each join adds one operation.",
      rebuild:"Give back a leaf for each leaf. Join two trees under the original operator."
    };
    // The small trees in the square use the same join as the rebuild fold.
    function miniature(v,cx,cy,w,h,scale=1) {
      const level=v=>v.left?1+Math.max(level(v.left),level(v.right)):0;
      const dy=h/Math.max(1,level(v));
      function draw(n,a,b,y) {
        const mid=(a+b)/2,rad=scale*15;
        const edges=n.left?`<path d="M${(a+mid)/2} ${y+dy}L${mid} ${y}L${(mid+b)/2} ${y+dy}" stroke="currentColor" stroke-width="2" fill="none"/>
          ${draw(n.left,a,mid,y+dy)}${draw(n.right,mid,b,y+dy)}`:"";
        return `${edges}<circle cx="${mid}" cy="${y}" r="${rad}" stroke="currentColor" stroke-width="1.6" fill="var(--paper)"/>
          <text x="${mid}" y="${y}" style="font-size:${scale*20}px">${symbol(n.text)}</text>`;
      }
      return draw(v,cx-w/2,cx+w/2,cy-(v.left?h/2:0));
    }
    function result(v,cx,cy,w=205,h=72,font=28) {
      if(typeof v==="object") return miniature(v,cx,cy,w,h);
      // Wrap long printer output at a space on the lower corners of
      // the square. Keep the literal spelling intact at phone widths.
      if(typeof v==="string" && w/(v.length*.61)<20 && h>0) {
        const split=v.lastIndexOf(" ",Math.floor(v.length/2));
        if(split>0) return result(v.slice(0,split),cx,cy-12,w,0,21)+
          result(v.slice(split+1),cx,cy+12,w,0,21);
      }
      const size=Math.min(font,w/(String(v).length*.61));
      return `<text x="${cx}" y="${cy}" style="font-size:${size}px">${v}</text>`;
    }
    function readStep(count) {
      const t=tree(),id=count-1;
      view.draw(t,{visible:count});
      let marks="";
      for(const [k,n] of order(t).entries()) {
        const [a,b]=locationFor(t,k);
        if(n.id===parent()) marks+=`<circle cx="${a}" cy="${b}" r="36" fill="none" stroke="var(--hot)" stroke-width="1.8" stroke-dasharray="4 4"/>`;
        if(n.id>=count) continue;
        if(n.id===id) view.parts[k].classList.add("pt-active");
        const v=value(n.id);
        if (mode==="rebuild") {
          // The numbered nodes themselves are the new copies as they light up.
          marks+=`<circle class="pt-copy" cx="${a}" cy="${b}" r="31" fill="none" stroke="var(--blue)" stroke-width="2"/>`;
        } else {
          const width=String(v).length*14.7+12;
          marks+=`<g class="pt-readout">
            <rect x="${a-width/2}" y="${b+35}" width="${width}" height="26" rx="6" fill="var(--paper)"/>
            ${result(v,a,b+48,n.id===4?370:n.children.length?225:95,0,24)}</g>`;
        }
        if(n.id!==id || reduced.matches) continue;
        const children=n.children.map(c=>order(t).findIndex(item=>item.id===c));
        for(const j of children) {
          const [u,v]=locationFor(t,j);
          marks+=`<circle class="pt-drop" cx="${a}" cy="${b}" r="7" style="--dx:${u-a}px;--dy:${v-b}px"/>`;
        }
      }
      detail.innerHTML=marks;
      const title=count===5?showValue(value(4)):count?`#${id}  →  ${showValue(value(id))}`:"Begin with the leaves.";
      say(readings,title,description[mode]);
    }
    const walk=timeline(readings,"Read the tree in postorder",readStep,930);
    const setParent=wire(square.querySelector(".pt-local .pt-choices"),i=>selectParent(i===0));
    function selectParent(root) {
      atRoot=root;
      changed=false;
      walk.reset(5,5);
      updateSquare();
      const node=tree().nodes[parent()];
      say(readings,`${symbol(node.text)}  ·  ${rule(node.text)}`,`This node returns ${showValue(value(node.id))}. Follow its two inputs around the square.`);
    }
    [1,3].forEach(k=>view.enable(k,()=>selectParent(order(tree())[k].id===tree().root)));

    // The blue route joins first. The orange route reads each child first.
    // The two endpoints are computed separately, including the experiment
    // in which only the proposed reading at this parent changes.
    let routes;
    function updateSquare() {
      const t=tree(), id=parent(), n=t.nodes[id], [l,r]=n.children;
      const s=Trees.square(t,id,mode,x,changed);
      setParent(atRoot?0:1);
      $("pt-change").textContent=changed?"Restore the rule":"Change the parent";
      $("pt-change").setAttribute("aria-pressed",changed);
      const answer=s.agrees?result(s.top,490,296,224,69,36):
        `<g class="pt-upper">${result(s.top,490,247,220,43,26)}</g>
         <path d="M370 297H610" stroke="var(--rule)"/>
         <g class="pt-lower">${result(s.bottom,490,348,220,43,26)}</g>`;
      const label=`Join first gives ${showValue(s.top)}. Read first gives ${showValue(s.bottom)}.`;
      diagramSvg.setAttribute("aria-label",label);
      diagramSvg.innerHTML=`
        <g class="pt-compass"><path d="M130 35V370M490 35V370M20 100H600M20 296H600"/></g>
        <g class="pt-route pt-upper">
          <path d="M243 100H377M490 163V${changed?203:234}"/>
          <path class="pt-tip" d="M380 100l-13 -6v12z M490 ${changed?206:237}l-6 -13h12z"/>
          <text x="310" y="72">join ${symbol(n.text)}</text>
          <text x="517" y="${changed?184:199}" class="pt-h">${changed?"h′":"h"}</text>
        </g>
        <g class="pt-route pt-lower">
          <path d="M130 163V234"/>
          <path id="pt-combine" d="M243 296H${changed?310:377}${changed?"Q340 296 365 343":""}"/>
          <path class="pt-tip" d="M130 237l-6 -13h12z ${changed?"M367 346l-12 -8 11 -6z":"M380 296l-13 -6v12z"}"/>
          <text x="77" y="199" class="pt-h">${changed?"h′ × h′":"h × h"}</text>
          <text x="310" y="263" class="pt-rule">${rule(n.text)}</text>
        </g>
        <g class="pt-pair">
          ${miniature(value(l,"rebuild"),69,100,106,60)}
          <text x="130" y="100">,</text>
          ${miniature(value(r,"rebuild"),191,100,106,60)}
        </g>
        <g class="pt-whole">${miniature(value(id,"rebuild"),490,100,216,82)}</g>
        <g class="pt-children">
          ${result(s.a,69,296,108,60)}<text x="130" y="296">,</text>${result(s.b,191,296,108,60)}
        </g>
        <g class="pt-destination">${answer}</g>
        <g class="pt-label">
          <text x="130" y="18">T(X) × T(X)</text><text x="490" y="18">T(X)</text>
          <text x="130" y="381">D × D</text><text x="490" y="386">D</text>
        </g>
        <circle class="pt-ball pt-upper" r="9"/><circle class="pt-ball pt-lower" r="9"/>`;
      routes={s,label};
      run.reset(4,4);
    }
    function routeStep(i,forward) {
      const {s,label}=routes;
      const caption=[
        ["Start with two trees.","Both routes begin with the same pair."],
        ["Two ways to start","Blue joins the trees. Orange reads each one separately."],
        ["One tree or two answers",`The orange route has ${showValue(s.a)} and ${showValue(s.b)}. Blue has the new tree.`],
        ["Finish the two routes",`Blue reads the parent. Orange applies the rule ${rule(tree().nodes[parent()].text)}.`],
        [s.agrees?"The two routes agree.":"The square no longer commutes.",label+(s.agrees?"":" Only the parent’s reading changed.")]
      ];
      say(square,...caption[i]);
      const corner=["pt-pair","pt-whole","pt-children","pt-destination"];
      corner.forEach((cls,j)=>diagramSvg.querySelector("."+cls).style.opacity=i>=[0,2,2,4][j]?1:.13);
      const moving=i===1 || i===3;
      const positions=i===1?[[226,100,402,100],[130,135,130,266]]:
        [[490,152,490,changed?247:296],[227,296,490,changed?348:296]];
      diagramSvg.querySelectorAll(".pt-ball").forEach((ball,j)=>{
        const [a,b,c,d]=positions[j];
        ball.style.opacity=moving?1:0;
        ball.setAttribute("cx",c);
        ball.setAttribute("cy",d);
        ball.getAnimations().forEach(anim=>anim.cancel());
        if(moving && !reduced.matches) {
          const offset=(x,y)=>({transform:`translate(${x-c}px,${y-d}px)`});
          const frames=[offset(a,b)];
          // When the answers diverge, follow the curved orange arrow
          // before carrying the answer to its separate landing point.
          if(changed && i===3 && j===1) {
            const path=$("pt-combine");
            for(let k=1;k<=16;k++) {
              const {x,y}=path.getPointAtLength(path.getTotalLength()*k/16);
              frames.push({...offset(x,y),offset:k/30});
            }
          }
          frames.push(offset(c,d));
          ball.animate(frames,{duration:1100,easing:"ease-in-out"});
        }
      });
      if(i===4 && forward && !reduced.matches) {
        diagramSvg.querySelector(".pt-destination").animate(
          [{opacity:.2},{opacity:1}],{duration:400});
      }
    }
    const run=timeline(square,"Travel around the commuting square",routeStep,1150);
    $("pt-change").onclick=()=>{changed=!changed;updateSquare();if(!reduced.matches) run.start()};
    const setters=[readings,square].map(el=>{
      const select=el.querySelector("select"), range=el.querySelector(".pt-value input");
      const setMode=wire(el.querySelector(".pt-choices"),i=>{mode=modes[i];refresh(el)});
      select.onchange=()=>{which=+select.value;atRoot=true;refresh(el)};
      range.oninput=()=>{x=+range.value;refresh()};
      return ()=>{
        setMode(modes.indexOf(mode));
        select.value=which;
        range.value=x;
        el.querySelector(".pt-value output").value=x;
        const show=which>=2 && mode==="evaluate";
        el.querySelector(".pt-value").hidden=!show;
        el.querySelector(".eyebrow").hidden=show;
      };
    });
    function refresh(animate) {
      changed=false;
      setters.forEach(set=>set());
      walk.reset(5,5);
      updateSquare();
      if(animate && !reduced.matches) (animate===readings?walk:run).start();
    }
    observers.push(i=>{which=i;atRoot=true;refresh()});
    refresh();
  }

  const group=opening();
  numbering(group);
  climb();
  recursion();
  operand();
  mathematics();
  document.addEventListener("visibilitychange",()=>{if(document.hidden) pauses.forEach(fn=>fn())});
  document.addEventListener("bookmenuopen",()=>pauses.forEach(fn=>fn()));
})();
