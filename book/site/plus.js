// A single reversible drawing. Each chapter enters one step further in.
(() => {
  const figure=document.getElementById("plus");
  const chapter=Number(figure.dataset.chapter);
  const {source,tokens,tree}=Exhibit;
  const plus=tokens.find(([a,b])=>source.slice(a,b)==="+");
  const start=source.lastIndexOf("fib",plus[0]);
  const endByte=source.indexOf(";",plus[1]);
  const row=tokens.filter(([a,b])=>a>=start&&b<=endByte);
  const {points,additions}=fibonacciMap(Execution.trace(10));
  // The first fib(4) owns the next five entries of the call trace.
  const first=points.find(c=>c.n===4).id;
  const small=points.slice(first,first+Sums.calls.length);
  const labels=["Byte","Token","Tree","Calls","fib(4)","Sum"];
  const mark=`<span class="pl-mark" aria-hidden="true">+</span>`;
  const stages=[
    [`Byte ${plus[0]} of the original program`,"Start counting at zero. Keep the indentation and line breaks. The dots between the calls are spaces."],
    [`One symbol · [${plus[0]}, ${plus[1]})`,"The spaces fall away. We know where the sign came from. Which pieces of the program will it join?"],
    [tree[12],"The parser finishes both calls before it gives the addition a number. This is the only addition in the definition."],
    [`One node, ${additions.length} additions`,"Pick a blue + to see the two values that reached it. Each orange leaf returns one."],
    ["Inside the first fib(4)","Follow the left calls from ten down to four. Only two of these five invocations reach #12."],
    ["(1 + 1) + 1","Keep what each call did. Two visits to the same + have become two different places in this sum."]
  ];
  figure.innerHTML=`<div class="pl-title">${mark} Follow the plus <span></span><a href="part-i.html#plus">Part I ↗</a></div>
    <div class="pl-map">${labels.map((s,i)=>`<button data-step="${i}">${s}</button>`).join("")}</div>
    <div class="pl-paper"><svg viewBox="0 0 640 380" role="img"></svg></div>
    <figcaption aria-live="polite"><b></b><small></small></figcaption>
    <div class="pl-controls">
      <button class="pl-play"></button>
      <button aria-label="Previous scene">←</button><button aria-label="Next scene">→</button>
      <input type="range" min="0" max="5" step=".01" aria-label="Journey of the plus sign">
      <button aria-label="Rewind" title="Rewind">↺</button>
    </div>
    <div class="pl-foot"><a class="pl-next"></a></div>`;
  const get=s=>figure.querySelector(s);
  const svg=get("svg"),caption=get("figcaption"),jump=get(".pl-next");
  const tabs=[...get(".pl-map").children];
  const [play,back,forward,bar,reset]=get(".pl-controls").children;
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||
    document.documentElement.classList.contains("still");
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>clamp(t)**2*(3-2*clamp(t));
  const mix=(a,b,t)=>a+(b-a)*t;
  const pair=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const g=(x,y,inner,alpha=1,cls="")=>alpha<=0?"":`<g class="${cls}" transform="translate(${x},${y})" opacity="${alpha}">${inner}</g>`;
  const text=(x,y,s,size=22,cls="")=>`<text x="${x}" y="${y}" class="${cls}" style="font-size:${size}px">${s}</text>`;
  const line=(d,cls="")=>`<path class="${cls}" d="${d}"/>`;
  const rect=(x,y,w,h,r=9,cls="")=>`<rect class="${cls}" x="${x-w/2}" y="${y-h/2}" rx="${r}" width="${w}" height="${h}"/>`;
  const circle=(r,cls="")=>`<circle class="${cls}" r="${r}"/>`;
  const sign=r=>circle(r,"pl-blue")+line(`M${-r*.53} 0H${r*.53}M0 ${-r*.53}V${r*.53}`,"pl-white");
  const guide=(x,y,r)=>g(x,y,circle(r,"pl-guide"));
  const link=([a,b],[x,y])=>`M${a} ${b} C${a} ${(b+y)/2} ${x} ${(b+y)/2} ${x} ${y}`;

  function syntax(t) {
    const drop=ease(t),join=ease(t-1);
    const tokenInk=1-ease((t-1)/.45);
    const treeInk=ease((t-1.48)/.52);
    const rootY=mix(mix(125,216,drop),87,join);
    const wingY=mix(216,263,join);
    let shapes="",letters="";
    // Each glyph travels from its byte on a ruler into its token,
    // then into one of the two call nodes. Spaces stay on the ruler.
    const at=i=>320+(i-plus[0])*30;
    for(let i=start;i<=endByte;i++) {
      const x=at(i)-15;
      shapes+=line(`M${x} 70v${i===plus[0]||i===plus[1]?20:10}`,"pl-tick");
      if(i<endByte&&source[i]===" ") shapes+=text(x+15,125,"·",26,"pl-muted");
    }
    let out=g(0,0,line("M35 70H605","pl-tick")+shapes+
      text(50,42,start,20,"pl-muted")+text(590,42,endByte-1,20,"pl-muted")+
      text(320,42,plus[0],23,"pl-accent")+line("M314 71h12l-6 9Z","pl-accent"),tokenInk);
    out+=g(0,0,guide(320,87,67)+text(320,28,"#12",22,"pl-accent")+
      [0,1].map(i=>{
        const x=i?478:162;
        return line(link([320,rootY],[x,wingY]))+rect(x,wingY,224,66,15)+
          text(x,wingY+63,i?"#11":"#7",22,"pl-accent");
      }).join(""),treeInk);
    for(const [a,b] of row) {
      if(a===plus[0])continue;
      const tokenX=at((a+b-1)/2);
      const side=a<plus[0]?0:1;
      const target=side?478:162;
      const middle=side?endByte-4.5:start+3.5;
      const landing=ease((t-.012*(a-start))/.8);
      const y=mix(mix(125,216,landing),wingY,join);
      letters+=g(0,0,rect(tokenX,216,(b-a)*30-4,50,7),drop*tokenInk);
      for(let i=a;i<b;i++) {
        const x=mix(at(i),target+(i-middle)*19,join);
        letters+=text(x,y,source[i],28);
        if(t<1)out+=g(0,0,line(`M${at(i)} 148V188`,"pl-guide"),1-landing);
      }
    }
    out+=g(0,0,rect(320,216,54,50,9,"pl-guide")+line("M320 148V188","pl-guide")+
      text(320,290,"What kind of token?",23,"pl-muted"),1-drop);
    out+=g(0,0,line("M320 246V273","pl-tick")+text(320,294,plus[2],23,"pl-accent")+
      text(320,330,`[${plus[0]}, ${plus[1]})`,21,"pl-muted"),drop*tokenInk);
    return out+letters+g(320,rootY,sign(19+join*22));
  }

  // Preserve the exact angles of the opening illustration, then pull
  // five existing points out of it. No second call tree is substituted.
  const fan=points.map(c=>[320+.73*c.r*Math.cos(c.angle),190+.73*c.r*Math.sin(c.angle)]);
  const arms=points.slice(1).map(c=>radialBranch(points[c.parent],c).map(([x,y])=>[320+.73*x,190+.73*y]));
  const zoom=[[320,60],[178,190],[84,316],[270,316],[472,190]];
  const unfolded=[[320,58],[205,172],[122,313],[295,313],[500,313]];
  function run(t,selected) {
    const open=ease(t-2),focus=ease((t-3-.18)/.82),fold=ease(t-4);
    const dim=1-ease((t-3)/.52);
    let out=g(0,0,guide(320,190,162)+guide(320,190,181),open*dim);
    const pos=points.map((c,i)=>{
      const k=i-first;
      if(t>3) return zoom[k]?pair(fan[i],pair(zoom[k],unfolded[k],fold),focus):fan[i];
      return pair([320,87],fan[i],open);
    });
    const size=i=>i===0?mix(41,16,open):points[i].n<3?4:6.6;
    const byId=id=>id>=first&&id<first+small.length;
    const order=c=>c.rank??points[c.parent].rank;
    const ready=c=>c.id===0?1:ease((t-2-.62*order(c)/additions.length)/.38);
    if(t<3)out+=g(0,0,syntax(2),1-ease((t-2)*3));
    for(let i=1;i<points.length;i++) {
      const c=points[i],p=c.parent;
      const opacity=byId(i)&&i!==first?1:dim;
      if(!opacity)continue;
      const [,b,d]=arms[i-1].map(v=>pair([320,87],v,open));
      const [x,y]=pos[p],[u,v]=pos[i];
      const path=`M${x} ${y}C${pair(b,[x,(y+v)/2],focus)} ${pair(d,[u,(y+v)/2],focus)} ${u} ${v}`;
      out+=g(0,0,line(path),opacity*open*.67);
    }
    for(const c of points) {
      const i=c.id;
      const opacity=ready(c)*(byId(i)?1:dim);
      if(opacity===0)continue;
      const [x,y]=pos[i];
      const r=byId(i)?mix(size(i),mix(46,35,fold),focus):size(i);
      const leaf=c.n<3;
      let body=leaf?circle(r,"pl-orange"):sign(r);
      if(byId(i)&&focus>0) {
        const showCall=ease((focus-.62)/.38);
        body=circle(r,leaf?"pl-orange":"pl-blue")+
          g(0,-fold*14,text(0,0,`fib(${c.n})`,22,leaf?"pl-rust":"pl-light"),showCall*(1-ease(fold*2)))+
          g(0,12*(1-fold),leaf?text(0,0,"1",31,"pl-rust"):sign(r),ease(2*fold-1));
        if(!leaf)body+=g(r+32,0,text(0,0,"#12",18,"pl-accent"),showCall);
      }
      if(t===3&&!leaf) {
        const hit=`<circle class="pl-hit" r="${Math.max(10,r+1)}"/>`;
        body=`<g data-rank="${c.rank}">${hit}${selected===c.rank?circle(r+3,"pl-ring"):""}${body}</g>`;
      }
      out+=g(x,y,body,opacity);
    }
    if(t>3&&t<4)out+=g(...pos[first],circle(25+focus*25,"pl-ring"),Math.sin((t-3)*Math.PI));
    return out;
  }

  const inset=document.createElement("div");
  inset.className="pl-inset";
  inset.innerHTML=`<label>Addition <output>54</output><input aria-label="Addition in return order" type="range" min="1" max="${additions.length}"></label>
    <a class="pl-trace">Trace this return ↗</a>`;
  get(".pl-controls").after(inset);
  const inspect=get(".pl-inset input");
  const traceLink=get(".pl-trace");
  let t,frame,selected=-1,animating=false,previous;
  function draw(value) {
    t=value;
    const index=Math.round(t);
    const here=t===3;
    const chosen=here&&selected>=0?additions[selected]:null;
    svg.innerHTML=t<=2?syntax(t):run(t,selected);
    bar.value=t;
    const state=[index,here,selected,animating,t===0,t===5].join();
    if(state===previous)return;
    previous=state;
    const [title,note]=chosen?
      [`fib(${chosen.n}) · ${chosen.left} + ${chosen.right} = ${chosen.value}`,
        `Addition ${selected+1} of ${additions.length}. Call ${chosen.id+1} reaches #12 after both its children return.`]:
      stages[index];
    caption.firstElementChild.textContent=title;
    caption.lastElementChild.textContent=note;
    svg.setAttribute("aria-label",title+". "+note);
    tabs.forEach((button,i)=>button.setAttribute("aria-pressed",index===i));
    bar.setAttribute("aria-valuetext",labels[index]+". "+title);
    back.disabled=t===0;
    forward.disabled=t===5;
    play.title=animating?"Pause":t===5?"Replay":"Play through";
    play.setAttribute("aria-label",play.title+" · Follow the plus");
    play.innerHTML=`<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="currentColor" d="${animating?"M6 4h4v16H6zM14 4h4v16h-4z":"M7 4 20 12 7 20Z"}"/></svg>`;
    inset.hidden=!here;
    if(here) {
      const rank=chosen?selected:additions.length-1;
      inspect.value=rank+1;
      get(".pl-inset output").value=rank+1;
      const a=additions[rank];
      traceLink.href=`03-interpreter.html?addition=${rank+1}#ev-calls`;
      traceLink.textContent=`Trace ${a.left} + ${a.right} ↗`;
    }
    const link=index<2?["02-parser.html#plus","Give the sign two children"]:
      index===2?["03-interpreter.html#plus","Run this node"]:
      index===3?["03-interpreter.html#ev-advance","Try regrouping"]:
      ["03-interpreter.html#sum","Add x and enter the pentagon"];
    jump.href=link[0];
    jump.textContent=link[1]+" →";
    if(new URL(jump.href).pathname===location.pathname&&jump.hash==="#plus") {
      jump.href=chapter===2?"#the-universal-property":"#ev-advance";
      jump.textContent=chapter===2?"Interpret a tree →":"Try regrouping →";
    }
  }

  let seen=false;
  function stop() {
    seen=true;
    cancelAnimationFrame(frame);
    if(animating) {animating=false;draw(t)}
  }
  function seek(value) {
    stop();
    selected=-1;
    draw(value);
  }
  function travel(goal,through=false) {
    stop();
    selected=-1;
    if(goal===t||reduced()&&!through) return draw(goal);
    const from=t;
    animating=true;
    const start=performance.now();
    const duration=goal===3?2080:goal===4?1750:1250;
    function tick(now) {
      const step=clamp((now-start)/duration);
      if(step<1) {
        if(!reduced())draw(mix(from,goal,step));
        frame=requestAnimationFrame(tick);
        return;
      }
      if(through&&goal<5) {
        draw(goal);
        const hold=performance.now();
        function wait(clock) {
          if(clock-hold>=2400)travel(goal+1,true);
          else frame=requestAnimationFrame(wait);
        }
        frame=requestAnimationFrame(wait);
      } else {
        animating=false;
        draw(goal);
      }
    }
    draw(t);
    frame=requestAnimationFrame(tick);
  }
  function pick(rank) {
    stop();selected=rank;draw(3);
  }
  svg.onclick=e=>{
    const target=e.target.closest("[data-rank]");
    if(target)pick(+target.dataset.rank);
  };
  inspect.oninput=()=>pick(+inspect.value-1);
  inspect.onpointerdown=stop;
  bar.oninput=()=>{
    const value=+bar.value;
    seek(Math.abs(value-Math.round(value))<.06?Math.round(value):value);
  };
  bar.onpointerdown=stop;
  bar.onkeydown=e=>{
    if(["ArrowRight","ArrowUp","ArrowLeft","ArrowDown"].includes(e.key)) {
      e.preventDefault();
      seek(e.key==="ArrowRight"||e.key==="ArrowUp"?Math.min(5,Math.floor(t)+1):Math.max(0,Math.ceil(t)-1));
    }
  };
  back.onclick=()=>travel(Math.max(0,Math.ceil(t)-1));
  forward.onclick=()=>travel(Math.min(5,Math.floor(t)+1));
  reset.onclick=()=>seek(0);
  tabs.forEach((button,i)=>button.onclick=()=>travel(i));
  play.onclick=()=>{
    if(animating)return stop();
    if(t===5)seek(0);
    travel(Math.floor(t)+1,true);
  };
  document.addEventListener("bookmenuopen",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&animating)stop()});
  figure.hidden=false;
  draw(reduced()?chapter:chapter-1);
  new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting&&animating)stop();
    if(!seen&&entry.intersectionRatio>.55)travel(chapter);
  },{threshold:[0,.55,.6]}).observe(svg);
})();
