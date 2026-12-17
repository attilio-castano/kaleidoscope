(() => {
  const $=id=>document.getElementById(id);
  const buttons=[...document.querySelectorAll("[data-site]")];
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const point=(angle,radius)=>[Math.cos(angle)*radius,Math.sin(angle)*radius];
  const polar=(angle,radius)=>point(angle,radius).join(" ");
  const tau=Math.PI*2;
  const {values,source,tree,tokens,targets}=Exhibit;
  const word=(count,s)=>count===1?s:s+"s";
  const title=(n)=>`fib(${n})`;
  const edges=[], calls=[];
  let timer, input, selected, focus, cursor=0;
  function describe(main,note) {
    $("observation").innerHTML=`<b>${main}</b><small>${note}</small>`;
  }
  function stop() {
    clearTimeout(timer);
    timer=undefined;
    $("observation").setAttribute("aria-live","polite");
    $("play").setAttribute("aria-label","Play the calls");
    $("play").innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 20 12 7 20Z" fill="currentColor"/></svg>';
  }
  // Divide a sector between the two children in proportion to their
  // leaf counts. Every returned one gets the same arc on the rim.
  function branch(n,site,parent,start,end) {
    const value=values[n-1], angle=(start+end)/2;
    const r=parent===null?0:n<=2?222:25+197*(input-n)/(input-2);
    const id=calls.length;
    const c={id,n,site,value,parent,r,angle};
    calls.push(c);
    if(parent!==null) {
      const p=calls[parent], delta=r-p.r;
      const a=p.r?p.angle:angle;
      const d=`M${polar(a,p.r)} C${polar(a,p.r+delta*.53)} ${polar(angle,r-delta*.5)} ${polar(angle,r)}`;
      edges.push(`<path d="${d}" data-edge="${id}"/>`);
    }
    if(n>2) {
      const split=start+(end-start)*values[n-2]/value;
      branch(n-1,"left",id,start,split);
      branch(n-2,"right",id,split,end);
    }
  }
  function plot(n) {
    stop();
    input=n;cursor=0;
    calls.length=edges.length=0;
    branch(n,"entry",null,-Math.PI/2,tau-Math.PI/2);
    $("arg").textContent=$("literal").textContent=n;
    $("input").value=n;
    $("input").style.setProperty("--done",100*(n-1)/9+"%");
    $("more").disabled=n===10;
    $("less").disabled=n===1;
    let circles=[56,111,166,222,243].map(r=>`<circle r="${r}"/>`).join("");
    for(let i=0;i<120;i++) {
      const a=i*tau/120;
      circles+=`<path d="M${polar(a,236)} L${polar(a,i%5?241:247)}"/>`;
    }
    $("circles").innerHTML=circles;
    $("spokes").innerHTML=edges.join("");
    $("nodes").innerHTML=calls.map(({id,angle,r,n,value,site})=>{
      const radius=!id?21:input<=5?17:input<=7?11:input===8?8:6.4;
      const name=`Call ${id+1}, fib(${n}) returns ${value}`;
      return `<g data-call="${id}" class="${n<3?"base":"sum"}" transform="translate(${polar(angle,r)})"
        role="button" aria-label="${name}" tabindex="${id?-1:0}" style="--delay:${id*4}ms">
        <title>${name}</title>
        <circle class="hit" r="${Math.max(11,radius+4)}"/>
        <circle class="seed" r="${radius}"/>
        ${!id||input<=5?`<text style="font-size:${id?21:25}px">${n}</text>`:""}
      </g>`;
    }).join("");
    focus=0;
    if (selected) highlight(selected);
    else overview();
  }
  function emphasize(test,one) {
    for(const el of $("nodes").children) {
      const i=+el.dataset.call;
      el.classList.toggle("muted",!test(calls[i]));
      el.classList.toggle("chosen",i===one);
      el.setAttribute("aria-pressed",i===one);
    }
    for(const el of $("spokes").children) el.classList.toggle("muted",!test(calls[+el.dataset.edge]));
    buttons.forEach(b=>b.setAttribute("aria-pressed",b.dataset.site===selected));
  }
  function overview() {
    selected=null;
    emphasize(()=>true);
    const count=calls.length, adds=values[input-1]-1;
    describe(`${title(input)} = <em>${values[input-1]}</em>`,`${count} ${word(count,"call")} · ${adds} ${word(adds,"addition")} · Select a circle to trace a call.`);
  }
  function highlight(site) {
    selected=site;
    const matches=c=>site==="def" || (site==="add"?c.n>2:c.site===site);
    const count=calls.filter(matches).length;
    const labels={def:"One definition",left:"fib(x−1)",right:"fib(x−2)",entry:title(input),add:"One plus sign"};
    const notes={def:"Every call enters the same body with its own x.",left:"The first recursive call takes one away.",right:"The second recursive call takes two away.",entry:"This call starts the whole computation.",add:"Each blue branch point adds two returned values."};
    const kind=site==="add"?"addition":"call";
    emphasize(matches);
    describe(`${labels[site]} · ${count} ${word(count,kind)}`,count?notes[site]:"This input returns one without making a recursive call.");
  }
  function inspect(i,playing=false) {
    const c=calls[i], path=new Set();
    for(let node=c;node;node=calls[node.parent]) path.add(node.id);
    selected=c.site;
    emphasize(t=>playing?t.id<=i:path.has(t.id),i);
    selected=null;
    const parent=calls[c.parent];
    const origin=parent?`${title(parent.n)} calls ${title(c.n)}`:"The first call";
    describe(`${title(c.n)} → <em>${c.value}</em>`,`${origin} · Call ${i+1} of ${calls.length}`);
    cursor=i+1;
  }
  buttons.forEach(b=>b.onclick=()=>{
    stop();cursor=0;
    if (selected===b.dataset.site) overview();
    else highlight(b.dataset.site);
  });
  function pick(el,keyboard) {
    stop();
    $("nodes").children[focus].setAttribute("tabindex","-1");
    focus=+el.dataset.call;
    el.setAttribute("tabindex","0");
    if (keyboard) el.focus({preventScroll:true});
    inspect(focus);
  }
  $("nodes").onclick=e=>{
    const g=e.target.closest("[data-call]");
    if (g) pick(g,false);
    else {stop();cursor=0;overview()}
  };
  $("nodes").onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1,Enter:0," ":0}[e.key];
    if(delta===undefined) return;
    e.preventDefault();
    pick($("nodes").children[(focus+delta+calls.length)%calls.length],true);
  };
  $("reset").onclick=()=>{selected=null;plot(10)};
  $("input").oninput=e=>plot(+e.target.value);
  $("less").onclick=()=>plot(input-1);
  $("more").onclick=()=>plot(input+1);
  $("play").onclick=()=>{
    if(timer) return stop();
    $("observation").setAttribute("aria-live","off");
    $("play").setAttribute("aria-label","Pause");
    $("play").innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4"/></svg>';
    if(cursor>=calls.length)cursor=0;
    function tick() {
      if (cursor===calls.length) {stop();overview();cursor=0;return}
      inspect(cursor,true);
      timer=setTimeout(tick,Math.max(motion.matches?350:125,Math.min(1150,9500/calls.length)));
    }
    tick();
  };
  document.addEventListener("bookmenuopen",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  plot(10);

  // These three excerpts refer to the recorded, unmodified fib(10).
  const fragment=source.indexOf("fib(x-1)");
  for(const [a,b,kind] of tokens) {
    if(a<fragment||a>=fragment+8)continue;
    const cell=document.createElement("span");
    cell.textContent=source.slice(a,b);
    cell.title=`${kind} · bytes [${a}, ${b})`;
    $("lexed").append(cell);
  }
  $("parsed").textContent=[7,11,15].map(i=>tree[i]).join("\n");
  $("resolved").textContent=`${tree[16]}\n#7, #11, #15 → function ${targets[7]}\nfib(10) → ${Exhibit.result.toFixed(1)}`;

  const points=Array.from({length:5},(_,i)=>polar(i*tau/5-Math.PI/2,122));
  $("five").innerHTML=`<g transform="translate(240 155)"><circle r="122" fill="none" stroke="#8397bc" stroke-dasharray="3 5"/>
    <path d="M${points.join("L")}Z" stroke="currentColor" stroke-width="1.6" fill="#244cc210"/>
    ${points.map((p,i)=>`<g transform="translate(${p})"><circle r="25" fill="var(--paper)" stroke="currentColor" stroke-width="2"/><text y="1">${"ABCDE"[i]}</text></g>`).join("")}
    <text class="math">x + fib(4)</text></g>`;
})();
