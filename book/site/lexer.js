// All motion is a function of one fractional step. Seeking backwards
// crosses the same states as playing forwards, including mid-fall.
(() => {
  const $=id=>document.getElementById("lx-"+id);
  const figure=document.getElementById("lexer");
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const code=$("code"), slider=$("time"), scroll=$("scroll"), stage=$("stage");
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp=n=>Math.min(1,Math.max(0,n));
  const smooth=n=>clamp(n)**2*(3-2*clamp(n));
  const escape=c=>({"&":"&amp;","<":"&lt;",">":"&gt;"," ":"·","\t":"⇥"})[c]??c;
  const span=t=>`[${t.start}, ${t.end})`;
  let trace, position, last, question, picked, answer, playing=false, frame, intro;
  let pitch, left, width, y, size;
  const x=i=>left+pitch*i;

  function layout() {
    // Byte boundaries are fixed on the ruler. Long edits pan with the cursor.
    const w=scroll.clientWidth, n=trace.length;
    pitch=Math.min(84,Math.max(30,(w-(w<450?39:68))/Math.max(n,1)));
    width=Math.max(w,Math.ceil(n*pitch+(w<450?39:68)));
    left=Math.floor((width-n*pitch)/2)-7;
    y=w<450?174:204;
    size=Math.min(40,pitch*.72);
    $("field").style.width=width+"px";
    stage.setAttribute("width",width);
    stage.setAttribute("height",y+65);
    trace.tokens.forEach((t,i)=>{
      const b=$("tokens").children[i], end=t.kind==="end";
      const area=end?26:pitch*(t.end-t.start);
      b.style.cssText=`left:${x(t.start)+(end?0:1)}px;top:${y-26}px;width:${area-2}px;height:83px;padding-top:58px`;
      b.textContent=area<48?({symbol:"sym",number:"num"}[t.kind]||t.kind):t.kind;
    });
    paint();
  }

  function paint(track=false) {
    const p=motion.matches?Math.floor(position):position;
    const prev=trace.steps[Math.floor(p)], s=trace.steps[Math.ceil(p)];
    const u=p%1 || 1, f=smooth(u);
    const i=mix(prev.i,s.i,smooth(u*1.7));
    const at=s.action==="error"?s.at:i;
    const cursor=x(at);
    if (track && width>scroll.clientWidth &&
        (cursor-scroll.scrollLeft<15 || cursor-scroll.scrollLeft>scroll.clientWidth-40)) {
      scroll.scrollLeft=cursor-scroll.clientWidth*.35;
    }
    const look=(s.action==="boundary" || (s.action==="emit" && prev.action==="boundary")) && s.i<trace.length;
    const emphasis=picked===null?null:trace.tokens[picked];
    const lip=y-22, base=64;
    let art=`<defs>
      <pattern id="lx-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(36)">
        <path d="M0 0V5" stroke="var(--blue)" stroke-width="1.5"/>
      </pattern>
    </defs>`;
    // Keep every original glyph visible. A selected token opens a window
    // between its two source boundaries, even after the scan has finished.
    function ribbon(start,end,box,active,alpha) {
      const a=x(start)+3,b=x(end)-3;
      const inset=(b-a-box)/2+8;
      const mid=(94+lip)/2;
      const outgoing=`C${b} ${mid} ${b-inset} ${mid} ${b-inset} ${lip}`;
      const incoming=`C${a+inset} ${mid} ${a} ${mid} ${a} 94`;
      art+=`<g opacity="${alpha}">
        <path d="M${a} 94H${b}${outgoing}H${a+inset}${incoming}Z" fill="var(--blue)" opacity="${active ? .09 : .035}"/>
        <path d="M${b} 94${outgoing}M${a+inset} ${lip}${incoming}" class="thread ${active?"active":""}"/>
        <path d="M${a} 87v6H${b}v-6" fill="none" stroke="var(--blue)" stroke-width="1.4"/>
      </g>`;
    }
    if (i<trace.length) {
      art+=`<path class="rail" d="M${x(i)} ${y+21}H${x(trace.length)}"/>`;
      for(let j=Math.ceil(i);j<trace.length;j++) {
        art+=`<path class="guide" d="M${x(j+.5)} ${y+18}v6" opacity=".8"/>`;
      }
    }
    for (let k=0;k<s.count;k++) {
      const t=trace.tokens[k];
      if(t.kind==="end") continue;
      const closing=s.action==="emit" && k===s.count-1;
      const active=emphasis?picked===k:k===s.count-1 && s.action==="emit";
      const alpha=emphasis && !active ? .38 : 1;
      const cx=(x(t.start)+x(t.end))/2;
      const text=trace.slice(t.start,t.end), font=Math.min(27,size*.86);
      const progress=closing?f:1;
      const boxWidth=mix(pitch*text.length-8,Math.min(pitch*text.length-7,Math.max(54,text.length*font*.63+27)),progress);
      const start=cx-boxWidth/2;
      ribbon(t.start,t.end,boxWidth,active,alpha);
      art+=`<g opacity="${alpha}">
        <g opacity="${progress}">
          <rect x="${start+3}" y="${lip+4}" width="${boxWidth}" height="44" rx="9" fill="url(#lx-hatch)"/>
          <rect x="${start}" y="${lip}" width="${boxWidth}" height="44" rx="9" fill="${active?"var(--blue)":"var(--paper)"}" stroke="var(--blue)" stroke-width="1.7"/>
        </g>`;
      for (let j=0;j<text.length;j++) {
        const tx=mix(x(t.start+j+.5),cx+(j-(text.length-1)/2)*font*.61,progress);
        art+=`<text x="${tx}" y="${y+font*.32}" font-size="${font}" fill="${active && progress>.45?"white":"var(--blue)"}">${escape(text[j])}</text>`;
      }
      art+="</g>";
    }

    // A candidate can grow, fail or close. Its bracket stays open until
    // the scanner emits a token. The final bounce is only three pixels.
    const falling=["letter","decimal","symbol"].includes(s.action);
    const error=s.action==="error";
    if (falling || look || s.action==="boundary" || (error && s.line!==112)) {
      const finish=s.i;
      const a=x(s.start), b=x(falling?mix(prev.i,s.i,smooth(u*1.45)):finish);
      if (b>a+6) {
        const c=error?"var(--hot)":"var(--blue)";
        art+=`<path d="M${a+4} 94V${y+17}H${b-4}V94Z" fill="${c}" opacity=".05"/>
          <path d="M${a+4} 90V${y+15}M${b-4} 90V${y+15}" class="thread"/>
          <path d="M${a+4} ${y+10}v11H${b-4}v-11" stroke="${c}" stroke-width="2" fill="none"/>`;
        for (let j=s.start;j<finish;j++) {
          const t=falling && j===finish-1?u:1;
          const drop=t<.76?Math.pow(t/.76,1.85):1+.027*Math.sin((t-.76)/.24*Math.PI);
          const font=mix(size,Math.min(27,size*.86),smooth(t));
          art+=`<text x="${x(j+.5)}" y="${mix(base,y,drop)+font*.32}" fill="${c}" font-size="${font}" opacity="${smooth(t*5)}">${escape(trace.slice(j,j+1))}</text>`;
        }
      }
    }
    const end=s.action==="end";
    art+=`<path class="guide" d="M${left} 32H${x(trace.length)}"/>`;
    for(let j=0;j<=trace.length;j++) {
      art+=`<path d="M${x(j)} 27v10" class="guide"/>
        <text class="index ${j===at?"hot":""}" x="${x(j)}" y="19">${j}</text>`;
    }
    const skipped=new Set();
    for (let j=0;j<=Math.ceil(p);j++) {
      const st=trace.steps[j];
      if(st.action==="comment" || st.action==="space")
        for(let k=st.start;k<st.i;k++)skipped.add(k);
    }
    for(const cell of trace.cells) {
      const hot=at===cell.start && (look||error);
      const past=emphasis?cell.start>=emphasis.start && cell.end<=emphasis.end:cell.start<i;
      const cx=x((cell.start+cell.end)/2);
      if(hot) art+=`<rect x="${x(at)+3}" y="40" width="${(cell.end-at)*pitch-6}" height="48" rx="6" fill="#f9dfd2" opacity="${s.action==="emit"?1-f:1}"/>`;
      const cls=hot?"hot":skipped.has(cell.start)?"skip":past?"past":"";
      art+=`<text x="${cx}" y="${base+size*.32}" font-size="${size}" class="${cls}">${escape(cell.text)}</text>`;
    }
    art+=`<path d="M${cursor-5} 27h10l-5 8z M${cursor} 35V95" stroke="var(--hot)" stroke-width="1.6" class="hot"/>`;
    if (end || error) {
      art+=`<g opacity="${f}"><path d="M${cursor} 95V${y+22}" stroke="var(--hot)" stroke-dasharray="3 3"/>
        <path d="M${cursor} ${y-22}v44" stroke="var(--hot)" stroke-width="2.5"/>
        <path d="M${cursor} ${y-29}l6 6-6 6-6-6z" class="hot"/></g>`;
    }
    stage.innerHTML=art;
    for (const [k,b] of [...$("tokens").children].entries()) {
      b.hidden=k>=prev.count;
      b.setAttribute("aria-pressed",picked===k);
    }
  }

  function describe(title,note) {
    $("main").textContent=title;
    $("note").textContent=note;
  }
  function explain(index) {
    const s=trace.steps[index], word=trace.slice(s.start,s.i);
    $("choice").hidden=index!==question || picked!==null;
    if (picked!==null) {
      const t=trace.tokens[picked];
      const msg=t.kind==="end"?"There are no bytes left to borrow.":`Its spelling is a view into the original source. It starts at byte ${t.start} and stops just before byte ${t.end}.`;
      return describe(`${span(t)}  ${t.kind} ${trace.slice(t.start,t.end)}`,msg);
    }
    switch(s.action) {
      case "start": return describe("Follow the first character.","Press play or step through the scan with the arrows.");
      case "space": return describe("A little space","The scanner advances. No token falls.");
      case "comment": return describe("A comment starts with #.","Skip the rest of this line. Even a comment takes up bytes.");
      case "letter": return describe(`Reading “${word}”`,"A name can continue with a letter, an underscore or a digit.");
      case "decimal": return describe(`Reading “${word}”`,word.includes(".")?"We’ve seen a decimal point. We can still take more digits.":"Another digit or a decimal point could follow.");
      case "symbol": return describe(`A single symbol, “${word}”`,"One byte is enough. The next step makes it a token.");
      case "boundary": {
        if (s.i===trace.length) return describe("The word reaches the end.","Now we can check the whole spelling for a keyword.");
        const next=trace.cells.find(c=>c.start===s.i).text;
        const what=next===" "?"the space":`“${next}”`;
        if(index===question) {
          const glyph=document.createElement("code"), name=document.createElement("code");
          glyph.textContent=next===" "?"a space":next;
          name.textContent=word;
          $("main").replaceChildren("Does ",glyph," belong to ",name,"?");
          $("note").textContent=`We’re looking at byte ${s.i}. We haven’t taken it yet.`;
          return;
        }
        return describe(`Stop before ${what}.`,"Now we have the whole word. Is it a keyword?");
      }
      case "emit": {
        const t=trace.tokens[s.count-1];
        const title=`${span(t)}  ${t.kind} “${word}”`;
        if (index===question+1 && question>=0) {
          const first=answer==="yes"?"That would take one byte too many. ":answer==="no"?"Exactly. ":"";
          return describe(title,first+`Only letters, digits and _ can extend a name. We’re still at byte ${s.i}.`);
        }
        return describe(title,{
          keyword:"The entire word matches a reserved word.",
          name:"The whole spelling is a name. Select its token to see the source.",
          number:"Keep the spelling. The parser will read its value later.",
          symbol:"The symbol gets its own token."
        }[t.kind]);
      }
      case "end": return describe(`[${s.i}, ${s.i})  end`,s.count>1?
        `${s.count-1} ${s.count===2?"token":"tokens"} and an empty end marker. Select a token to trace it back.`:
        "Only the empty end marker remains.");
      case "error": return describe(`Byte ${s.at} · ${s.message}`,"The scan stops here. Edit the source to try again.");
    }
  }
  function follow(line) {
    $("line").textContent=`lexer.mojo · ${line}`;
    const top=Math.max(62,Math.min(line-3,112));
    for(const row of $("mojo").querySelectorAll("[data-line]")) {
      const n=+row.dataset.line;
      row.hidden=n<top || n>=top+8;
      if (line===n) row.setAttribute("aria-current","step");
      else row.removeAttribute("aria-current");
    }
  }

  let current=-1;
  function render(track=true) {
    paint(track);
    slider.value=position;
    slider.style.setProperty("--done",(100*position/last)+"%");
    $("prev").disabled=position===0;
    $("next").disabled=position===last;
    const index=Math.floor(position);
    if(index===current) return;
    current=index;
    const s=trace.steps[index];
    $("counter").textContent=`${s.i} / ${trace.length}`;
    explain(index);
    follow(s.line);
    slider.setAttribute("aria-valuetext",`Byte ${s.i} of ${trace.length}. ${$("main").textContent}`);
  }

  function stop() {
    clearTimeout(intro);
    cancelAnimationFrame(frame);
    playing=false;
    $("caption").setAttribute("aria-live","polite");
    $("play").title=position===last?"Replay":"Play";
    $("play").setAttribute("aria-label",$("play").title);
    $("play").querySelector("path").setAttribute("d","M7 4 20 12 7 20Z");
  }
  function seek(value) {
    position=Math.min(last,Math.max(0,value));
    stop();
    picked=null;
    answer=null;
    current=-1;
    render();
  }
  function play(until=last) {
    if(playing) return stop();
    if(position===last) seek(0);
    clearTimeout(intro);
    picked=null;
    if (until===last) current=-1;
    playing=true;
    $("play").title="Pause";
    $("play").setAttribute("aria-label","Pause");
    $("play").querySelector("path").setAttribute("d","M7 4h4v16H7zM14 4h4v16h-4z");
    $("caption").setAttribute("aria-live","off");
    let time=performance.now();
    function tick(now) {
      const next=Math.floor(position)+1;
      const action=trace.steps[next].action;
      const duration=({boundary:300,emit:470,letter:640,decimal:590,symbol:510,space:320})[action]||620;
      position=Math.min(next,position+Math.max(0,now-time)/(motion.matches?Math.max(650,duration):duration));
      time=now;
      if (position===until || (next===question && position===next)) stop();
      render();
      if (playing) frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function load() {
    stop();
    trace=traceLexer(code.value);
    last=trace.steps.length-1;
    slider.max=last;
    position=0;
    current=-1;
    answer=picked=null;
    question=trace.steps.findIndex(s=>s.action==="boundary" && s.i<trace.length);
    $("length").textContent=trace.length+(trace.length===1?" byte":" bytes");
    const buttons=trace.tokens.map((t,k)=>{
      const b=document.createElement("button");
      b.setAttribute("aria-label",[t.kind,trace.slice(t.start,t.end),span(t)].filter(Boolean).join(" "));
      b.onclick=()=>{
        stop();
        picked=picked===k?null:k;
        current=-1;
        render(false);
      };
      b.hidden=true;
      return b;
    });
    $("tokens").replaceChildren(...buttons);
    scroll.scrollLeft=0;
    layout();
    seek(0);
  }
  const previous=()=>seek(Math.ceil(position)-1);
  const next=()=>seek(Math.floor(position)+1);
  $("prev").onclick=previous;
  $("next").onclick=next;
  $("reset").onclick=()=>seek(0);
  $("play").onclick=()=>play();
  slider.onpointerdown=stop;
  slider.oninput=()=>seek(+slider.value);
  slider.onkeydown=e=>{
    if (["ArrowRight","ArrowUp","ArrowLeft","ArrowDown"," "].includes(e.key)) {
      e.preventDefault();
      if(e.key===" ") play();
      else if(e.key==="ArrowRight" || e.key==="ArrowUp") next();
      else previous();
    }
  };
  for(const id of ["yes","no"]) $(id).onclick=()=>{
    seek(question);
    answer=id;
    $("choice").hidden=true;
    $("play").focus({preventScroll:true});
    if(motion.matches) {
      position++;
      render();
    } else play(question+1);
  };
  function edit(open) {
    stop();
    $("editor").hidden=!open;
    $("edit").setAttribute("aria-expanded",open);
    $("edit").lastChild.textContent=open?"Close editor":"Edit source";
    if(open) code.select();
    else $("edit").focus({preventScroll:true});
  }
  $("edit").onclick=()=>edit($("editor").hidden);
  code.oninput=load;
  code.onkeydown=e=>{if(e.key==="Escape") edit(false)};
  for(const b of $("editor").querySelectorAll("button[type=button]")) {
    b.onclick=()=>{code.value=b.textContent;load();play()};
  }
  $("editor").onsubmit=e=>{e.preventDefault();load();play()};
  document.addEventListener("bookmenuopen",stop);
  document.addEventListener("visibilitychange",()=>{if (document.hidden) stop()});
  figure.hidden=false;
  load();
  new ResizeObserver(()=>layout()).observe(scroll);
  // Once, on arrival, let the first three letters fall and wait for a guess.
  if(!motion.matches && !document.hidden && !location.hash) {
    intro=setTimeout(()=>{
      const box=stage.getBoundingClientRect();
      if(box.top>=0 && box.bottom<innerHeight) play();
    },550);
  }
})();
