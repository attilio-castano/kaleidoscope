// Four ordered leaves. The gap between two leaves names the same plus
// throughout a rotation, even when it changes depth.
(() => {
  const {trees,names,start,moves,expression}=Sums;
  const el=document.getElementById("ev-rotate");
  const formula=i=>expression(trees[i],["x",1,1,1]);
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mix=(a,b,t)=>a+(b-a)*t;
  const pair=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const line=(a,b,cls="")=>`<path class="${cls}" d="M${a}L${b}"/>`;
  const dot=([x,y],r,cls)=>`<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
  const group=(p,body,cls="")=>`<g class="${cls}" transform="translate(${p})">${body}</g>`;

  el.innerHTML=`
    <div class="rot-head"><output></output><span></span></div>
    <div class="ev-paper rot-stage">
      <div class="rot-tree">
        <svg viewBox="0 0 320 300" role="img"></svg>
        <button></button><button></button>
      </div>
      <svg class="rot-map" viewBox="0 0 320 300" role="img"></svg>
    </div>
    <div class="rot-nav"><button>Walk for me</button><button>Reset</button></div>
    <figcaption aria-live="polite"><b></b><small></small></figcaption>`;
  el.setAttribute("aria-label","Discover the shapes of x + fib(4) by rotating the tree");
  el.hidden=false;
  const [tree,map]=el.querySelectorAll("svg");
  const [a,b,play,reset]=el.querySelectorAll("button");
  const handles=[a,b];
  const title=el.querySelector("figcaption b"),note=el.querySelector("small");
  const tally=el.querySelector(".rot-head span"),sum=el.querySelector("output");
  const layouts=trees.map(root=>{
    const points={},edges=[];
    function visit(t,depth) {
      points[t.id]=[34+42*(t.first+t.last),t.left?36+76*depth:264];
      if(t.left) for(const c of [t.left,t.right]) {
        edges.push([t.id,c.id]);
        visit(c,depth+1);
      }
    }
    visit(root,0);
    return {points,edges};
  });

  // The two ends of the rotating edge trade places on opposite arcs.
  // The other branches follow their endpoints. Leaves never move.
  function drawTree(from,to=from,t=0) {
    const source=layouts[from],goal=layouts[to],points={};
    const move=moves(from).find(m=>m.target===to);
    for(const [id,p] of Object.entries(source.points)) {
      const q=points[id]=pair(p,goal.points[id],t);
      if(move && (id===move.parent||id===move.child))
        q[0]+=(id===move.parent?1:-1)*41*Math.sin(t*Math.PI);
    }
    // A branch can be grafted onto another plus as the edge turns.
    // Slide just that end along the rotating edge, including any stem
    // above the rotation, so scrubbing never makes a branch jump.
    const edges=source.edges.map(([u,v])=>{
      if(!move||u===move.parent&&v===move.child) return line(points[u],points[v]);
      const [a,b]=u===move.parent||u===move.child?
        goal.edges.find(([,child])=>child===v):[u,v===move.parent?move.child:v];
      return line(pair(points[u],points[a],t),pair(points[v],points[b],t));
    });
    const origin=(from===start?1-t:0)+(to===start?t:0);
    tree.innerHTML=edges.join("")+
      Object.entries(points).map(([id,p])=>{
        const leaf=id[0]==="l", fresh=id==="p0";
        const label=leaf?id==="l0"?"x":"1":"+";
        const cls=leaf?"leaf":fresh?"fresh":"plus";
        const tag=origin&&!leaf?`<text x="28" y="0" class="rot-tag" opacity="${origin}">${fresh?"new":"#12"}</text>`:"";
        return group(p,dot([0,0],19,cls)+`<text>${label}</text>`+tag,cls);
      }).join("");
  }

  // The map records traversed edges, not just adjacent visited vertices.
  // With five trees in hand there is still one last move to discover.
  const places=trees.map((_,i)=>{
    const angle=(i-start)*2*Math.PI/trees.length;
    return [160+112*Math.sin(angle),154-112*Math.cos(angle)];
  });
  const visited=new Set(),links=new Map();
  const key=(i,j)=>Math.min(i,j)+"-"+Math.max(i,j);
  const closed=()=>links.size===trees.length;
  const tiny=layouts.map(({points,edges})=>{
    const p=id=>[(points[id][0]-160)*.157,(points[id][1]-150)*.143];
    return edges.map(([u,v])=>line(p(u),p(v))).join("")+
      Object.keys(points).map(id=>dot(p(id),2.7,id[0]==="l"?"result":"tick")).join("");
  });
  function centre() {
    return [160,150].map((base,k)=>{
      const axis=[...visited].map(i=>places[i][k]);
      return base-(Math.min(...axis)+Math.max(...axis))/2;
    });
  }
  function drawMap(offset,from,to,t,added=false,found=false) {
    const done=closed();
    const face=done?`<polygon points="${places.join(" ")}" opacity="${t*t}"/>`:"";
    const trail=[...links.values()].map(([i,j])=>{
      const fresh=added&&from===i&&to===j;
      return line(places[i],fresh?pair(places[i],places[j],t):places[j],"rot-side");
    }).join("");
    const nodes=[...visited].map(i=>{
      const size=visited.size===1?1.48:1;
      const scale=found&&i===to?t:found&&visited.size===2&&i===from?mix(1.48,1,t):size;
      const [x,y]=places[i];
      const label=done?`<text x="${(160-x)*.43}" y="${(154-y)*.43}" opacity="${t}" class="rot-letter">${names[i]}</text>`:"";
      return group(places[i],`<g transform="scale(${scale})">
        ${dot([0,0],32,"rot-vertex")}${tiny[i]}${label}</g>`,i===to?"rot-here":"");
    }).join("");
    const pen=t<1?dot(pair(places[from],places[to],t),5,"result"):"";
    map.innerHTML=group(offset,face+trail+nodes+pen);
  }

  let current,options,frame,drag,timer,previous;
  function rest() {
    cancelAnimationFrame(frame);
    drawTree(current);
    drawMap(centre(),current,current,1);
    el.classList.remove("turning");
  }
  function animate(duration,draw,finish) {
    cancelAnimationFrame(frame);
    if(reduced()||!duration) return finish();
    el.classList.add("turning");
    const begin=performance.now();
    function tick(now) {
      const f=Math.min(1,Math.max(0,(now-begin)/duration));
      draw(f*f*(3-2*f));
      if(f<1) frame=requestAnimationFrame(tick);
      else finish();
    }
    tick(begin);
  }
  function update() {
    // Keep a consistent direction for each keyboard button. Legal moves
    // themselves always come from the tree, independent of the drawing.
    options=moves(current).sort((a,b)=>(a.target-current+5)%5-(b.target-current+5)%5);
    const {points}=layouts[current];
    handles.forEach((button,i)=>{
      const {parent,child,target}=options[i];
      const [x,y]=pair(points[parent],points[child],.5);
      button.style.left=x/3.2+"%";
      button.style.top=y/3+"%";
      button.dataset.target=names[target];
      const traced=links.has(key(current,target));
      button.setAttribute("aria-label","Rotate to "+formula(target)+(traced?", traced":", unexplored"));
      button.title=formula(target);
      button.classList.toggle("traced",traced);
    });
    sum.textContent=formula(current);
    tree.setAttribute("aria-label",sum.textContent+(current===start?". Two inner additions from expression 12, one new outer addition.":""));
    tally.textContent=visited.size+(visited.size===1?" tree":" trees")+" · "+links.size+(links.size===1?" edge":" edges");
    map.setAttribute("aria-label",tally.textContent+". "+[...links.values()].map(([i,j])=>formula(i)+" to "+formula(j)).join(". "));
    const fresh=options.some(m=>!links.has(key(current,m.target)));
    const [heading,hint]=closed()?
      ["The associahedron for four inputs",`Tree ${names[current]} · Each corner is a grouping. Each side is one rotation. Try another lap.`]:
      !links.size?["Try one rotation","Tap either orange arrow, or pull it slowly away from the branch."]:
      !fresh?["You’ve been here before.","Follow a blue arrow until you find an orange one."]:
      visited.size===5?["One move left to try.","Where will the orange arrow take you?"]:
      ["Which turn will take you somewhere new?","Orange marks an unexplored turn. Blue takes you back along a line you’ve drawn."];
    title.textContent=heading;
    note.textContent=hint;
    reset.disabled=!links.size;
    play.textContent=timer?"Pause":closed()?"Walk again":"Walk for me";
  }
  function turn(to,fraction=0) {
    const from=current,before=centre();
    const added=!links.has(key(from,to)), found=!visited.has(to);
    if(added) links.set(key(from,to),[from,to]);
    visited.add(to);
    previous=from;
    current=to;
    const after=centre();
    update();
    animate(690*(1-fraction*.6),t=>{
      drawTree(from,to,mix(fraction,1,Math.min(1,t*1.35)));
      drawMap(pair(before,after,t),from,to,t,added,found);
    },rest);
  }
  function stop() {
    clearInterval(timer);
    timer=0;
    update();
  }
  function rewind() {
    drag=null;
    previous=null;
    current=start;
    visited.clear();
    visited.add(current);
    links.clear();
    stop();
    rest();
  }
  reset.onclick=rewind;
  play.onclick=()=>{
    if(drag) return;
    if(timer) return stop();
    if(closed()) rewind();
    // Following the unused edge closes the boundary even after a detour.
    function step() {
      const next=options.find(m=>!links.has(key(current,m.target)))||
        options.find(m=>m.target!==previous);
      turn(next.target);
      if(closed()) stop();
    }
    timer=setInterval(step,1480);
    step();
  };
  for(const [i,button] of handles.entries()) {
    button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 32 32"><path transform="${i?"translate(32 0) scale(-1 1)":""}" d="M24 21a9 9 0 1 1 0-10l1 2m-7-1 7 1 1-7"/></svg>`;
    button.onpointerdown=e=>{
      if(drag||e.button!==0) return;
      stop();
      rest();
      button.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,to:options[i].target,t:0,moved:false};
    };
    button.onpointermove=e=>{
      if(drag?.id!==e.pointerId) return;
      const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
      if(distance>6) drag.moved=true;
      if(!drag.moved) return;
      el.classList.add("turning");
      drag.t=Math.min(1,distance/100);
      drawTree(current,drag.to,drag.t);
    };
    button.onpointerup=e=>{
      if(drag?.id!==e.pointerId) return;
      const {to,t,moved}=drag;
      drag=null;
      if(!moved||t>=.5) turn(to,t);
      else animate(t*500,f=>drawTree(current,to,t*(1-f)),rest);
    };
    button.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId) {drag=null;rest()}
    };
    button.onclick=e=>{
      if(!e.detail&&!drag) {stop();turn(options[i].target)}
    };
  }
  rewind();
  document.addEventListener("bookmenuopen",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting&&timer) stop()}).observe(el);
})();
