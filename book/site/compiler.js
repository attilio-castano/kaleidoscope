(() => {
  const motion=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mount=(id,label,html)=>{
    const el=document.getElementById("ir-"+id);
    el.setAttribute("aria-label",label);
    el.innerHTML=html;
    el.hidden=false;
    return el;
  };
  const controls=`<div class="ir-player">
    <button class="ir-play"></button><button aria-label="Previous step">←</button>
    <button aria-label="Next step">→</button><input type="range" min="0" step="1">
    <output></output><button aria-label="Rewind">↺</button></div>`;
  const caption=`<figcaption aria-live="polite"><b></b><small></small></figcaption>`;
  function say(el,title,note) {
    el.querySelector("figcaption b").textContent=title;
    el.querySelector("figcaption small").textContent=note;
  }
  function player(el,label,last,draw) {
    const [play,back,next,bar,out,reset]=el.querySelector(".ir-player").children;
    bar.max=last;
    bar.setAttribute("aria-label",label);
    let timer=0,index=0;
    function state() {
      play.title=timer?"Pause":index===last?"Replay":"Play";
      play.setAttribute("aria-label",play.title+" · "+label);
      play.innerHTML=`<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="currentColor" d="${timer?"M7 4h4v16H7zM14 4h4v16h-4z":"M7 4 20 12 7 20Z"}"/></svg>`;
    }
    function stop() {clearInterval(timer);timer=0;state()}
    function show(i,animate) {
      index=i;
      if(i===last) stop();
      state();
      back.disabled=!i;
      next.disabled=i===last;
      bar.value=i;
      out.value=`${i+1} / ${last+1}`;
      draw(i,animate&&motion());
      bar.setAttribute("aria-valuetext",out.value+" · "+el.querySelector("figcaption b").textContent);
    }
    function seek(i,animate=true) {stop();show(i,animate)}
    play.onclick=()=>{
      if(timer)return stop();
      document.dispatchEvent(new Event("irplay"));
      timer=setInterval(()=>show(index+1,true),1620);
      show(index===last?0:index+1,true);
    };
    back.onclick=()=>seek(index-1,false);
    next.onclick=()=>seek(index+1);
    reset.onclick=()=>seek(0,false);
    bar.oninput=()=>seek(+bar.value,false);
    bar.onpointerdown=stop;
    for(const type of ["bookmenuopen","irplay","visibilitychange"]) document.addEventListener(type,stop);
    new IntersectionObserver(([e])=>{if(!e.isIntersecting)stop()}).observe(el);
    return seek;
  }
  const text=(x,y,t,cls="")=>`<text x="${x}" y="${y}" class="${cls}">${t}</text>`;
  function walk() {
    const program=Emission.compile(Compiled[0].body,"advance");
    // The displayed lines come from the Mojo module. Tree ids refer to
    // the same postfix order as in the expression list in Chapter 2.
    const lines=Compiled[0].module.split("\n").slice(1,-2).map(line=>line.trim());
    const el=mount("walk","Emit advance one leaf at a time",`
      <div class="ir-head"><span class="eyebrow">x + (1 + 1)</span><span>Input unknown</span></div>
      <div class="ir-paper ir-writing">
        <svg viewBox="0 0 300 274" role="group" aria-label="Choose a node to visit it"></svg>
        <div class="ir-sheet">${lines.map(s=>`<div>${s.replace(/%(?:x|\d+)/g,v=>`<strong>${v}</strong>`)}</div>`).join("")}<div>}</div></div>
      </div>${caption}${controls}`);
    const svg=el.querySelector("svg"),rows=[...el.querySelectorAll(".ir-sheet div")];
    const positions=[[42,222],[151,222],[258,222],[205,125],[125,38]];
    const nodes=program.tree.nodes;
    svg.innerHTML=nodes.map(n=>n.children.map(id=>{
      const [x,y]=positions[n.id],[a,b]=positions[id];
      return `<path data-edge="${id}" d="M${a} ${b}C${a} ${(y+b)/2} ${x} ${(y+b)/2} ${x} ${y}"/>`;
    }).join("")).join("")+nodes.map(({id,text:t})=>`
      <g transform="translate(${positions[id]})" role="button" tabindex="0" aria-label="Visit node ${id}, ${t}">
        <circle class="ring" r="33"/><circle r="25"/><text>${t}</text>
      </g>`).join("");
    const choices=[...svg.querySelectorAll("g")];
    const steps=[
      ["What can a leaf give us?","Press play or choose a node. We have a place for x, but no value yet."],
      ["The argument already has a name","The left leaf returns %x. The page still has no instructions."],
      ["Give the first one a name","Write a constant. Pass %0 up to the waiting addition."],
      ["Another leaf, another name","The values agree. For now each occurrence gets its own line."],
      ["The two ones meet","The inner + receives %0 and %1. It writes an addition and gives back %2."],
      ["We can write the outer addition","The root receives %x and %2. The result has a name even while x is unknown."],
      ["The function is ready","Return %3 to whoever calls advance. We finished the function without choosing x."]
    ];
    const seek=player(el,"Write the function",6,(i,animate)=>{
      el.querySelector(".ir-flight")?.remove();
      rows.forEach((r,j)=>{
        r.classList.toggle("waiting",j>0&&j>=i&&i<6);
        r.setAttribute("aria-hidden",r.classList.contains("waiting"));
        r.classList.toggle("current",j===i-1);
      });
      choices.forEach((node,j)=>{
        const ready=j<i;
        node.classList.toggle("done",ready);
        node.setAttribute("aria-pressed",j===i-1);
        node.querySelector("text").textContent=ready?program.names[j]:nodes[j].text;
        node.setAttribute("aria-label",`Node ${j}, ${nodes[j].text}${ready?" returns "+program.names[j]:""}`);
      });
      for(const edge of svg.querySelectorAll("path")) edge.classList.toggle("done",+edge.dataset.edge<i);
      say(el,...steps[i]);
      if(!animate||!i)return;
      const origin=choices[Math.min(4,i-1)].getBoundingClientRect();
      const target=rows[i-1].querySelector("strong").getBoundingClientRect();
      if(i>1) rows[i-1].animate([{opacity:.1,transform:"translateY(-7px)"},{opacity:1,transform:"translateY(0)"}],
        {duration:370,delay:330,fill:"backwards"});
      const frame=el.getBoundingClientRect();
      const chip=document.createElement("span");
      chip.className="ir-flight";
      chip.textContent=program.names[Math.min(4,i-1)];
      el.append(chip);
      const [x,y]=[origin.x+origin.width/2-frame.x,origin.y+origin.height/2-frame.y];
      const [u,v]=[target.x+target.width/2-frame.x,target.y+target.height/2-frame.y];
      chip.animate([[x,y,0],[(x+u)/2,(y+v)/2-35,1],[u,v,0]].map(([a,b,opacity])=>({
        transform:`translate(${a}px,${b}px) translate(-50%,-50%)`,opacity
      })),{duration:740,easing:"ease-in-out"}).onfinish=()=>chip.remove();
    });
    choices.forEach((node,i)=>{
      node.onclick=()=>seek(i+1);
      node.onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();node.onclick()}};
    });
    seek(0);
  }

  function desk() {
    const el=mount("desk","Inspect the definitions used by an instruction",`
      <form><label>def f(x) <input aria-label="Function body" maxlength="64" spellcheck="false" autocomplete="off" value="x * x + 1"></label>
      <button>Emit</button></form>
      <div class="ir-options" aria-label="Example bodies">${["x * x + 1","x * (x + 1)","x < 3","x + 0.1"].map(s=>`<button>${s}</button>`).join("")}</div>
      <div role="alert"></div>
      <div class="ir-output">
        <div class="ir-head"><span class="eyebrow">Definition</span><span>Value</span></div>
        <div class="ir-lines"></div>
        <div class="ir-input"><label for="ir-x"></label><input id="ir-x" type="range" min="-5" max="10" value="3" aria-label="Supply x">
        <button type="button">Copy MLIR</button></div>
        ${caption}
      </div><div class="ir-credit">Browser model · one expression in x</div>`);
    const form=el.querySelector("form"),input=form.querySelector("input"),lines=el.querySelector(".ir-lines");
    const slider=el.querySelector("#ir-x"),copy=el.querySelector(".ir-input button");
    const output=el.querySelector(".ir-output"),error=el.querySelector('[role="alert"]');
    let program,selected,rows,buttons;
    function inspect(index) {
      selected=index;
      const row=rows[index];
      buttons.forEach((b,i)=>{
        b.setAttribute("aria-pressed",index===i);
        b.classList.toggle("operand",row.args.includes(rows[i].result));
      });
      const note=row.args.length===2&&row.args[0]===row.args[1]?"Both operands use a single definition.":
        row.args.length?"The highlighted definitions supply the operands.":index?"A constant needs no earlier result.":"The caller supplies this argument.";
      say(el,row.args.length?row.args.join(" and ")+" → "+row.result:index?row.result+" is a literal":"%x is already in scope",note);
    }
    function evaluate() {
      el.querySelector(".ir-input label").textContent="x = "+slider.value;
      const values=Emission.run(program,+slider.value);
      buttons.forEach((b,i)=>{
        const n=values.get(i===rows.length-1?program.result:rows[i].result);
        const cell=b.querySelector("output");
        const label=Object.is(n,-0)?"−0":String(n);
        if(motion()&&cell.textContent!==label)cell.animate([{opacity:.3},{opacity:1}],{duration:300});
        cell.textContent=label;
      });
    }
    function compile() {
      try {program=Emission.compile(input.value)}
      catch(e) {error.textContent=e.message;output.hidden=true;return}
      error.textContent="";
      output.hidden=false;
      copy.textContent="Copy MLIR";
      rows=[{line:"%x : f64",result:"%x",args:[]},...program.rows,
        {line:`return ${program.result} : f64`,result:"return",args:[program.result]}];
      lines.replaceChildren();
      buttons=rows.map(({line},i)=>{
        const b=document.createElement("button");
        b.innerHTML="<span></span><output></output>";
        b.firstChild.textContent=line;
        b.onclick=()=>inspect(i);
        lines.append(b);
        return b;
      });
      evaluate();
      inspect(Math.max(1,rows.length-2));
    }
    form.onsubmit=e=>{e.preventDefault();compile()};
    input.oninput=()=>{error.textContent="";output.hidden=true};
    el.querySelectorAll(".ir-options button").forEach(b=>b.onclick=()=>{input.value=b.textContent;compile()});
    slider.oninput=evaluate;
    copy.onclick=async()=>{
      try {await navigator.clipboard.writeText(program.moduleText);copy.textContent="Copied"}
      catch {
        const pre=document.createElement("textarea");
        pre.value=program.moduleText;
        pre.readOnly=true;
        copy.after(pre);
        pre.select();
        pre.onblur=()=>pre.remove();
      }
    };
    compile();
  }

  function square() {
    const el=mount("square","Compare two routes from source to answer",`
      <div class="ir-options" aria-label="Input">${["4","2⁵²","2⁵³","2⁵³ + 2"].map(s=>`<button>x = ${s}</button>`).join("")}</div>
      <div class="ir-paper"><svg viewBox="0 0 590 333" role="img"></svg></div>
      <div class="ir-options" aria-label="Compiler choice"><button>Keep the tree</button><button>Move the parentheses</button></div>
      ${caption}${controls}
      <details class="ir-listing"><summary>Inspect the generated function</summary>
      <pre></pre><p></p></details>
      <div class="ir-credit">Recorded in Mojo and mlir-runner · <a href="site/results.js">See the runs ↗</a></div>`);
    const svg=el.querySelector("svg");
    const [inputs,shapes]=el.querySelectorAll(".ir-options");
    let at=0,shape=0;
    const seek=player(el,"Compare the two routes",3,(i,animate)=>{
      const [x,a]=Compiled[0].rows[at],b=Compiled[shape].rows[at][2];
      const match=a===b,open=i===3;
      const listing=el.querySelector(".ir-listing");
      const original=Compiled[0].module.split("\n");
      listing.querySelector("pre").replaceChildren(...Compiled[shape].module.split("\n").map((line,k)=>{
        const row=document.createElement("span");
        row.textContent=line;
        row.classList.toggle("edited",original[k]!==line);
        return row;
      }));
      listing.querySelector("p").textContent=shape?
        "The marked lines come from emitting the other tree. The first addition now uses %x.":
        "The first addition uses the two constants. Only the second needs %x.";
      const value=n=>at===0?n:x===n?"x":`x + ${BigInt(n)-BigInt(x)}`;
      const format=n=>BigInt(n).toLocaleString("en-US");
      const box=(x,y,s,cls="")=>`<g transform="translate(${x} ${y})" class="${cls}"><rect x="-114" y="-31" width="228" height="62" rx="15"/>${text(0,0,s)}</g>`;
      const route=(d,arrow,step,hot=false)=>`<g class="${i<step?"future":hot?"orange":"blue"}">
          <path class="${step===i?"flow":""}" d="${d}"/><path d="${arrow}"/></g>`;
      const left=value(a),right=value(b);
      svg.innerHTML=route("M244 69H346","M335 63l11 6 -11 6",1)+
        route("M128 101V237","M122 226l6 11 6-11",2,true)+
        route("M462 101V237","M456 226l6 11 6-11",2)+
        text(295,40,"compile","hint")+text(128,16,"Source","hint")+text(462,16,"Generated order","hint")+
        text(60,172,"interpret","hint")+text(501,172,"run","hint")+
        box(128,69,Compiled[0].body)+box(462,69,i?Compiled[shape].body:"?",shape&&i?"changed":"")+
        box(128,270,open?left:"?",open?"hot":"")+box(462,270,open?right:"?",open?"done":"")+
        text(295,270,open?match?"=":"≠":"·",match?"equal":"different")+
        text(295,164,"x =","hint")+text(295,195,["4","2⁵²","2⁵³","2⁵³ + 2"][at],"given");
      if(animate) svg.querySelectorAll(".flow").forEach(path=>{
        const l=path.getTotalLength();
        path.animate([{strokeDasharray:l,strokeDashoffset:l},{strokeDasharray:l,strokeDashoffset:0}],{duration:760});
      });
      const [title,note]=[
        ["An expression and a free input","Which two additions should the compiler write?"],
        [shape?"We changed the tree":"The compiler kept the tree","The top arrow is independent of x."],
        ["Supply the same x on both sides",`The interpreter and the generated function both receive ${format(x)}.`],
        [match?shape?"The change is invisible here":"The two routes agree":"The square breaks",
          match?`Both return ${format(a)}.${shape?" Can you separate them?":" Try moving the parentheses."}`:
          `The interpreter returns ${format(a)}. The changed function returns ${format(b)}.`]
      ][i];
      say(el,title,note);
      svg.setAttribute("aria-label",`${Compiled[0].body}. ${i?"Compiled order "+Compiled[shape].body+". ":""}${title}. ${note}`);
    });
    for(const group of [inputs,shapes]) {
      [...group.children].forEach((b,k)=>{
        b.setAttribute("aria-pressed",k===0);
        b.onclick=()=>{
          for(const other of group.children)other.setAttribute("aria-pressed",b===other);
          if(group===inputs)at=k;else shape=k;
          seek(3);
        };
      });
    }
    seek(3,false);
  }
  walk();
  desk();
  square();
})();
