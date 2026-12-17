// All the illustrations share one viewBox. A node keeps its infix gap or
// leaf number even as it changes from a call into an arithmetic expression.
const Figure = (() => {
  const $ = id => document.getElementById(id);
  const art = $("art"), ink = "var(--ink)", paper = "var(--paper)";
  const blue = "var(--blue)", orange = "var(--hot)";
  const reduced = () => document.documentElement.classList.contains("still");
  const text = (x,y,s,cls="",size=0) =>
    `<text x="${x}" y="${y}" class="${cls}" style="${size?"font-size:"+size+"px":""}">${s}</text>`;
  const circle = (x,y,r,fill,stroke="none",w=1,cls="") =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" class="${cls}"/>`;
  const path = (d,stroke,width=1,extra="") =>
    `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" ${extra}/>`;
  const group = (x,y,inner,attrs="") =>
    `<g transform="translate(${x} ${y})" ${attrs}>${inner}</g>`;
  const button = (key,label) =>
    `role="button" tabindex="0" data-key="${key}" aria-label="${label}"`;
  const mix = (a,b,f) => a+(b-a)*f;
  const lerp = (a,b,f) => a.map((v,i) => mix(v,b[i],f));
  const clamp = f => Math.max(0,Math.min(1,f));
  let frame, links=[], current={}, lastView="";
  function animate(ms, draw) {
    cancelAnimationFrame(frame);
    if (!ms || reduced()) return draw(1);
    const started=performance.now();
    function tick(now) {
      const t=Math.min(1,Math.max(0,(now-started)/ms));
      draw(t*t*(3-2*t));
      if (t<1) frame=requestAnimationFrame(tick);
    }
    draw(0);
    frame=requestAnimationFrame(tick);
  }
  function prepare(view,label) {
    lastView=view;
    for (const id of ["construction","handles","lens","map","vertices"]) $(id).removeAttribute("opacity");
    art.setAttribute("aria-label",label);
    for (const id of ["construction","map","handles","lens","flights"]) $(id).replaceChildren();
    if (view==="map" || view==="detail" || view==="spacing" || view==="grid") {
      current={}; links=[];
      $("branches").replaceChildren();
      $("vertices").replaceChildren();
    }
  }

  // Positions are [x, y, radius]. Hold leaf positions fixed during rotations.
  const calls = {p2:[300,78,52], p1:[184,207,47], l3:[439,207,46],
    l1:[93,344,46], l2:[278,344,46]};
  const sum = {p2:[300,69,38], p1:[187,190,38], l3:[465,340,37],
    l1:[135,340,37], l2:[300,340,37]};
  const fibEdges=Sums.calls.flatMap(c=>c.left?[[c.id,c.left.id],[c.id,c.right.id]]:[]);
  const labels = {l0:"x",l1:"1",l2:"1",l3:"1",p0:"+",p1:"+",p2:"+"};
  function layout(t,x=65,width=470,top=48,height=308) {
    const points={},edges=[];
    function place(n,depth) {
      const mid=x+width*(n.first+n.last)/6;
      points[n.id]=n.left ? [mid,top+depth*height/3,31] : [mid,top+height,32];
      if (n.left) for(const child of [n.left,n.right]) {
        edges.push([n.id,child.id]);
        place(child,depth+1);
      }
    }
    place(t,0);
    return {points,edges};
  }
  function node(id,r,opts) {
    const leaf=id[0]==="l", active=id===opts.selected;
    const original=opts.origin&&id!=="p0"&&!leaf;
    const added=opts.origin&&id==="p0";
    const color=id==="l0"||added?ink:leaf?orange:blue;
    const fill=active||original?color:id==="l0"?"#eeeef1":leaf?"#fff0df":"#ebefff";
    const front=active||original?"light":id==="l0"?"math":leaf?"rust":added?"":"accent";
    const call=Sums.calls.find(c=>c.id===id);
    const f=opts.morph??1;
    let out=group(4,5,circle(0,0,r,"url(#hatch)",color,1),`style="color:${color}"`)+
      circle(0,0,r,fill,color,2);
    if (active) out+=circle(0,0,r+7,"none",color,1);
    if (call && f<1) out+=group(0,-29*f,text(0,0,`fib(${call.n})`,front+" math",r*.57),`opacity="${clamp(1.4-2*f)}"`);
    if (f>0) out+=group(0,29*(1-f),text(0,0,labels[id],front,leaf?r*.96:r*1.17),`opacity="${clamp(2*f-.55)}"`);
    if (original||added) out+=group(r+34,0,text(0,0,added?"new":"#12",added?"tiny":"tiny accent"),
      `opacity="${clamp(3*f-2)}"`);
    if (opts.done?.has(id)) out+=group(r*.79,-r*.69,circle(0,0,17,ink,paper,2)+text(0,0,call.value,"light",23));
    if (opts.describe) out+=circle(0,0,r+10,"none","none",1,"focus");
    return out;
  }
  function drawTree(points,edges,opts,ms) {
    const start=current,old=links;
    links=edges;
    const keys=Object.keys(points);
    const focus=document.activeElement?.dataset.key;
    $("vertices").innerHTML=keys.map(id=>{
      const attrs=opts.describe?button("call-"+id,opts.describe(id)):"";
      return `<g id="node-${id}" ${attrs}></g>`;
    }).join("");
    const groups=keys.map(id=>$("node-"+id));
    if (focus?.startsWith("call-") && opts.describe) $("node-"+focus.slice(5))?.focus({preventScroll:true});
    function wire([a,b]) {
      const [x,y]=current[a], [u,v]=current[b];
      const bend=(v-y)*.46*(1-(opts.morph??1));
      const d=`M${x} ${y} C${x} ${y+bend} ${u} ${v-bend} ${u} ${v}`;
      const lit=opts.selected===b||opts.done?.has(b);
      return path(d,lit?blue:"#6178a2",lit?3.2:2.2);
    }
    const inEdges=list=>([a,b])=>list.some(([c,d])=>a===c&&b===d);
    const stale=old.filter(([a,b])=>points[a]&&points[b]&&!inEdges(edges)([a,b]));
    const keep=edges.filter(inEdges(old)),fresh=edges.filter(e=>!inEdges(old)(e));
    function draw(f) {
      current={};
      keys.forEach((id,i)=>{
        const p=points[id];
        const origin=start[id] || [p[0]-(id==="l0"?100:0),p[1]-45,p[2]*.65];
        current[id]=lerp(origin,p,f);
        const [x,y,r]=current[id];
        const el=groups[i];
        el.setAttribute("transform",`translate(${x} ${y})`);
        if (!start[id]) el.setAttribute("opacity",f);
        if (!f||f===1||origin[2]!==p[2]) el.innerHTML=node(id,r,opts);
      });
      $("branches").innerHTML=keep.map(wire).join("")+
        `<g opacity="${1-f}">${stale.map(wire).join("")}</g><g opacity="${f}">${fresh.map(wire).join("")}</g>`;
      if (opts.flight) {
        const [from,to,value]=opts.flight;
        const [x,y]=lerp(current[from],current[to],f);
        $("flights").innerHTML=group(x,y,circle(0,0,18,ink,paper,2)+text(0,0,value,"light",24),
          `opacity="${Math.sin(Math.PI*f)}"`);
      }
      if (opts.extra) opts.extra(f);
    }
    if (opts.manual) {
      cancelAnimationFrame(frame);
      draw(0);
      return draw;
    }
    animate(ms,draw);
  }
  function showCalls(index,ms) {
    const {events,calls:list}=Sums;
    const {call,returning}=events[index];
    prepare("calls",`Five calls to fib. ${returning?"Returning from":"Entering"} fib(${call.n}).`);
    const parent=list.find(c=>c.left===call||c.right===call);
    const done=new Set(list.filter(c=>c.finish<=index).map(c=>c.id));
    const opts={morph:0,selected:call.id,done,describe:id=>{
      const c=list.find(x=>x.id===id);
      return `Visit fib(${c.n}), call ${list.indexOf(c)+1} of five`;
    }};
    if (returning && parent && ms) opts.flight=[call.id,parent.id,call.value];
    $("construction").innerHTML=circle(300,78,72,"none","none",1,"guide")+
      path("M36 207H557M34 344H562","#9ba8c2",.9,'stroke-dasharray="3 6"')+
      text(171,115,"x − 1","math accent",23)+text(435,115,"x − 2","math accent",23)+
      text(68,257,"x − 1","math accent",22)+text(296,257,"x − 2","math accent",22);
    drawTree(calls,fibEdges,opts,ms);
  }
  function showSum(fraction) {
    prepare("sum","Calls turn into two additions and three ones.");
    const next=layout(Sums.trees[Sums.start]);
    const morph=Math.min(1,fraction),attach=Math.max(0,fraction-1);
    const points={};
    for (const id in calls) points[id]=lerp(lerp(calls[id],sum[id],morph),next.points[id],attach);
    if (attach>0) {
      points.l0=lerp([-65,356,32],next.points.l0,attach);
      points.p0=lerp([300,-60,31],next.points.p0,attach);
    }
    $("construction").innerHTML=path("M32 355H568","#9ba8c2",1,'stroke-dasharray="3 6"');
    drawTree(points,attach>0?next.edges:fibEdges,{morph,origin:!!$("study")&&morph>.72},0);
  }
  function showRotation(index,visited,ms) {
    const tree=Sums.trees[index],{points,edges}=layout(tree);
    const name=Sums.names[index];
    if (lastView==="map") {
      current=thumbnail(index);
      links=edges;
    }
    prepare("rotation",`Tree ${name}, ${Sums.expression(tree,["x",1,1,1])}. Two possible rotations.`);
    $("construction").innerHTML=path("M32 356H568","#9ba8c2",1,'stroke-dasharray="3 6"')+
      text(55,42,`Tree ${name}`,"math accent",25)+miniature(index,visited);
    $("handles").innerHTML=Sums.moves(index).map(({parent,child,target})=>{
      const [x,y]=lerp(points[parent],points[child],.5);
      const arrow=`<g transform="scale(${points[parent][0]<points[child][0]?1:-1} 1)">
        <path d="M-9 4a10 10 0 1 1 17 1 L5 9M5 2v7h7" stroke="white" fill="none" stroke-width="2.2" stroke-linecap="round"/></g>`;
      return group(x,y,circle(0,0,19,blue,paper,3)+arrow+circle(0,0,26,"transparent","none",1,"focus"),
        `class="handle" ${button("turn-"+target,"Rotate to tree "+Sums.names[target])}`);
    }).join("");
    drawTree(points,edges,{extra:f=>$("handles").setAttribute("opacity",Math.max(0,2*f-1))},ms);
  }

  // A drag can be reversed all the way back to the original bracketing.
  function previewRotation(from,to) {
    const source=layout(Sums.trees[from]);
    const target=layout(Sums.trees[to]);
    current=source.points;
    links=source.edges;
    return drawTree(target.points,target.edges,{manual:true,extra:f=>{
      $("handles").setAttribute("opacity",clamp(1-4*f));
      links=f<.5?source.edges:target.edges;
    }},0);
  }

  const positions = [[300,51],[492,157],[421,336],[179,336],[108,157]];
  const polygon = "M"+positions.map(p=>p.join(" ")).join("L")+"Z";
  function miniature(index,visited) {
    const dots = positions.map(([x,y],i) => !visited.has(i)?"":circle(x,y,23,
      i===index?orange:blue,blue,5));
    const segments = positions.map(([x,y],i)=>{
      const j=(i+1)%5;
      return visited.has(i)&&visited.has(j) ? path(`M${x} ${y}L${positions[j].join(" ")}`,blue,6):"";
    });
    return group(486,8,`<g transform="scale(.175)">${segments.join("")}${dots.join("")}</g>`);
  }
  function thumbnail(i) {
    const [x,y]=positions[i];
    const {points}=layout(Sums.trees[i],x-28,56,y-22,43);
    for (const p of Object.values(points)) p[2]=3.6;
    return points;
  }
  function glyph(tree,active) {
    const {points,edges}=layout(tree,-28,56,-22,43);
    const stroke=active ? "white" : ink;
    let content = "";
    for (const [a,b] of edges) {
      content += path(`M${points[a].slice(0,2).join(" ")}L${points[b].slice(0,2).join(" ")}`,stroke,1.8);
    }
    for (const [id,[x,y]] of Object.entries(points)) {
      const color=id.startsWith("l") ? active?"#ffac88":orange : active?"#fff":blue;
      content+=circle(x,y,3.6,color);
    }
    return content;
  }

  // Shrink the actual large tree into its place on the map, then grow the
  // boundary in both directions from that vertex.
  function unfold(index, origin, ms) {
    const end=thumbnail(index);
    const {edges}=layout(Sums.trees[index]);
    const map=$("map");
    const nodes=[...map.querySelectorAll("[data-key]")];
    const sides=[...map.querySelectorAll(":scope > path")].slice(1);
    const details=[...map.querySelectorAll(":scope > text")];
    animate(ms, f=>{
      const t=clamp(f*2);
      const points={};
      for (const key in end) points[key]=lerp(origin[key],end[key],t);
      const wires=edges.map(([l,r])=>path(`M${points[l].slice(0,2).join(" ")}L${points[r].slice(0,2).join(" ")}`,blue,2));
      const dots=Object.entries(points).map(([key,[x,y,r]])=>group(x,y,
        circle(0,0,r,paper,key[0]==="p"?blue:orange,2)+text(0,0,labels[key],"",r)));
      $("flights").innerHTML=t<1?group(0,0,wires.join("")+dots.join(""),`opacity="${clamp((1-t)*8)}"`):"";
      const distance=i=>Math.min((i-index+5)%5,(index-i+5)%5);
      nodes.forEach((node,i)=>node.setAttribute("opacity",clamp((f-.47-.18*distance(i))*6)));
      sides.forEach((side,i)=>{
        const d=Math.min(distance(i),distance((i+1)%5));
        side.style.opacity=clamp((f-.46-.17*d)*6)*.7;
      });
      details.forEach(el=>el.setAttribute("opacity",clamp((f-.78)*5)));
      map.firstElementChild.setAttribute("opacity",clamp((f-.78)*5));
    });
  }

  let oldVertex;
  function showMap(index, results, trail, paths, ms, branches=null) {
    const {names,trees,expression} = Sums;
    const start = (lastView==="map") ? oldVertex : index;
    const origin=lastView==="rotation" ? current : null;
    const click = document.activeElement?.dataset.key;
    oldVertex=index;
    prepare("map","The five bracketings in order, with rotations between neighbours. "+(paths?"Signed errors.":"Computed answers."));
    const [a,b] = positions[start], [x,y] = positions[index];
    const tags = paths ? ["a","b","c","d"] : ["x",1,1,1];
    const answer = i => branches ? branches[i] : results[i].value;
    const show = i => paths ? signed(results[i].error) : branches ? String(answer(i)) : small(answer(i),results[0].exact-3n);
    let body = path(polygon,blue,0,'style="fill:#244cc208"');
    for (let i=0;i<5;i++) {
      const j=(i+1)%5, changed=answer(i)!==answer(j);
      const used=trail.some((v,k)=>k && ((v===i && trail[k-1]===j)||(v===j && trail[k-1]===i)));
      const d="M"+positions[i].join(" ")+"L"+positions[j].join(" ");
      body += path(d,changed ? orange : blue,used?5:2,
        `opacity="${used?1:.7}" ${changed?'stroke-dasharray="7 6"':""}`);
    }
    for (const [i,[u,v]] of positions.entries()) {
      const active=i===index, bad=paths && results[i].error!==0n;
      const color=bad?orange:blue;
      const val=show(i);
      const description=`${names[i]} · ${val}`;
      body += group(u,v,circle(0,0,42,active?color:paper,color,active?2.5:1.5) +
        glyph(trees[i],active) + circle(0,0,48,"none","none",1,"focus") +
        text([110,40,0,0,-40][i],i===0?0:60,description,bad?"rust":"accent",23),
        button("vertex-"+i,`Inspect tree ${names[i]}, ${expression(trees[i],tags)}, ${paths?"error":"answer"} ${val}`));
    }
    body+=text(300,167,`TREE ${names[index]}`,"tiny accent",17) +
      text(300,213,expression(trees[index],tags),"",25) +
      text(300,254,branches ? `if → ${answer(index)}` : "= "+(paths?results[index].value:show(index)),
        (paths&&results[index].error?"rust":"accent")+
        (paths && results[index].value>100000000000n?" digits":""),paths && results[index].value>100000000000n?19:27);
    $("map").innerHTML=body;
    if (click?.startsWith("vertex-")) $("map").querySelector('[data-key="'+click+'"]')?.focus({preventScroll:true});
    $("construction").innerHTML = `<ellipse cx="300" cy="209" rx="202" ry="158" class="guide"/>`;
    if (origin && !paths) return unfold(index,origin,1400);
    animate(ms,f=>{
      $("flights").innerHTML=start===index||f===1?"":circle(mix(a,x,f),mix(b,y,f),8,ink,paper,2);
    });
  }

  function signed(x) { return x>0n?"+"+x:String(x).replace("-","−"); }
  function small(value,x) {
    if (x<1000n || value<x) return String(value);
    return value===x ? "x" : "x + "+(value-x);
  }

  // Centre each row on the page. One numerical unit is always 16 pixels
  // in the viewBox. The hollow end is the start of the next interval.
  const gridX=(i,gap)=>300+(i-4)*16*gap, gridY=r=>64+134*r;
  function strip(gap,k,active) {
    const radius=8*gap;
    let arcs="", points="";
    for (let i=0;i<=8;i++) {
      const u=gridX(i,gap);
      if (i<8) {
        arcs+=path(`M${u} 0a${radius} ${radius} 0 0 1 ${radius*2} 0`,blue,1.6,
          'style="fill:#244cc216"');
      }
      const color=i===k?orange:blue;
      points+=i===8 ? circle(u,0,6,paper,blue,2) :
        circle(u,0,i===k?8:5.5,color,paper,1.5);
    }
    const base=path(`M${gridX(0,gap)} 0H${gridX(8,gap)}`,blue,1.8);
    const ring=active?circle(gridX(k,gap),0,12,"none",orange,1.8):"";
    return arcs+base+points+ring;
  }
  function showGrid(k) {
    const rows=Sums.miniature, {values}=Sums.doubling(k);
    prepare("grid",`Four significant bits. Eight points in each row. Gaps of 1, 2, then 4. Following ${values.join(", ")}.`);
    cancelAnimationFrame(frame);
    const x=gridX, y=gridY;
    let fan="", labels="", still="", buttons="";
    for (let i=0;i<=8;i++) {
      const line=rows.map(({gap},r)=>`${r?"L":"M"}${x(i,gap)} ${y(r)}`).join("");
      if (i===k) fan+=path(line,orange,2.5);
      else fan+=path(line,blue,1.3,'opacity=".25"');
    }
    for (const [r,row] of rows.entries()) {
      const {gap,start}=row;
      still+=group(0,y(r),strip(gap,k,false),`data-row="${r}"`);
      if (r<2) {
        labels+=(k===0?"":text(x(0,gap)-28,y(r),start,"accent",28))+
          text(x(8,gap)+28,y(r),2*start,"accent",28)+
          text(x(k,gap),y(r)-36-6*gap,values[r],r?"rust halo middle":"rust halo",29);
        const a=x(0,gap)-44, b=x(0,2*gap)-44;
        const angle=Math.atan2(y(1)-y(0),b-a)*180/Math.PI;
        labels+=group((a+b)/2,y(r)+67,
          `<g transform="rotate(${angle})">${path("M-44 0H44m-9 -6 9 6-9 6",blue,1.6)}</g>`+
          text(-30,-14,"×2","accent",25));
      } else {
        for (let i=0;i<=8;i++) {
          const u=x(i,gap);
          labels+=text(u,y(r)+39,row.at(i),i===k?"rust":"accent",28);
          if (i<8) buttons+=group(u,y(r),
            '<rect x="-30" y="-30" width="60" height="94" rx="12" class="focus"/>',
            button("point-"+i,`Follow ${Sums.doubling(i).values.join(", ")}`)+` aria-pressed="${i===k}"`);
        }
      }
    }
    $("construction").innerHTML=fan;
    $("branches").innerHTML=still;
    $("lens").innerHTML=labels;
    $("handles").innerHTML=buttons;
    const middle=$("lens").querySelector(".middle");
    // Only the three landing positions describe machine numbers. Between
    // them we interpolate the drawing along the same lines as the fan.
    return t=>{
      const r=Math.min(1,Math.floor(t));
      const gap=mix(rows[r].gap,rows[r+1].gap,t-r);
      $("flights").innerHTML=group(0,y(t),strip(gap,k,true));
      // Let the moving row pass through the middle label.
      middle.setAttribute("opacity",clamp((Math.abs(t-.66)-.21)*10));
      for (const g of $("branches").children) {
        g.setAttribute("opacity",.48*clamp(Math.abs(t-Number(g.dataset.row))*6));
      }
    };
  }

  // Interpolate distances, never the (potentially unrepresentable) probe.
  // A unit on the integer ruler always occupies 65 drawing units.
  const offsetLabel = d => d===0 ? "x" : "x "+(d<0?"−":"+")+" "+Math.abs(d);
  const unitLabel = gap => ({0.125:"⅛",0.25:"¼",0.5:"½"})[gap] || String(gap);
  const spacingY = 234, rulerUnit=65;
  const nearestProbe = x=>Math.max(-4,Math.min(4,Math.round((x-300)/rulerUnit)));
  function scallops(origin,y,unit,right) {
    let arcs="", points="";
    for (const sign of [-1,1]) {
      const stride = unit*(sign<0 ? right/2 : right);
      const width=sign<0 ? origin-25 : 575-origin;
      const count = Math.ceil(width/stride);
      const r=stride/2;
      for (let i=1;i<=count;i++) {
        const px=origin+sign*i*stride;
        const left=sign<0?px:px-stride;
        const d=`M${left} ${y}a${r} ${r} 0 0 1 ${stride} 0`;
        const visible=clamp((width-(i-1)*stride)/stride);
        arcs+=path(d,blue,1.6,`style="fill:#244cc210" opacity="${visible}"`);
        points+=circle(px,y,Math.min(6,stride*.29),blue);
      }
    }
    return `<g clip-path="url(#span)">${arcs}${path(`M25 ${y}H575`,blue,1.7)}${points}${circle(origin,y,8,blue,paper,2)}</g>`;
  }

  // Dimension one interval on either side of the power of two.
  function measure(sign,gap) {
    const length=gap*rulerUnit;
    const index=Math.floor(130/length);
    const a=300+sign*index*length, b=a+sign*length;
    const h=Math.max(94,spacingY-length/2-32);
    return path(`M${a} ${spacingY-10}V${h}H${b}V${spacingY-10}`,blue,1,'opacity=".45"')+
      path(`M${a} ${h-5}v10m0 -5H${b}m0 -5v10`,blue,1.8)+
      text((a+b)/2,h-22,unitLabel(gap)+(gap>1?" units":" unit"),"accent",26);
  }

  // Put [8,16) and [16,32) end to end, then magnify the join.
  // Around 16 at four bits and 2^53 at 53 bits the offsets coincide.
  function joinRows(f) {
    const slide=clamp(f/.25), zoom=clamp((f-.30)/.25);
    const unit=mix(16,rulerUnit,zoom), y=spacingY;
    const left=group(-4*unit*slide,mix(gridY(0),y,slide),strip(unit/16));
    const right=group(8*unit*slide,mix(gridY(1),y,slide),strip(unit/8));
    const seam=mix(gridX(0,2),300,slide);
    const fade=clamp((.90-f)*12);
    const labels=text(300,32,"Four bits · x = 16","accent",30)+
      text(seam,mix(gridY(1),y,slide)+42,16,"accent",28)+
      group(300,y,text(-unit,42,15,"accent",28)+text(2*unit,42,18,"accent",28)+
        text(unit,42,17,"rust",28),
        `opacity="${clamp((zoom-.54)*3)}"`);
    const marker=group(300+unit,y,circle(0,0,12,paper,orange,2.6),`opacity="${clamp((zoom-.54)*3)}"`);
    return `<g clip-path="url(#span)">${left}${right}</g><g opacity="${fade}">${labels}</g>${marker}`;
  }

  let pitch=2, selected=1;
  function showSpacing(n,ms) {
    const {x,e,left,right,exact,offset}=n;
    const label=offsetLabel(offset);
    const before=lastView==="spacing"?pitch:right;
    const join=lastView==="grid" && e===53 && offset===1 && !reduced();
    selected=offset;
    const focus=document.activeElement?.dataset.key;
    prepare("spacing",`Float64 at 2 to the power ${e}. Left gap ${left}, right gap ${right}. Testing ${label}.`);
    const project=d=>300+d*rulerUnit;
    const px=project(offset);
    const y=spacingY;
    let guides="",buttons="";
    for(let d=-4;d<=4;d++) {
      const u=project(d);
      const match=d===offset;
      guides+=path(`M${u} ${y+5}V303`,match?orange:"#7484a3",match?2.2:1,
        match?'stroke-dasharray="5 4"':'stroke-dasharray="2 5"');
      const mark=match ? '<path d="M0 -11L11 0 0 11 -11 0Z" fill="var(--hot)"/>' :
        path("M0 -8V8",ink,1.6);
      const tick=d===0?"x":(d<0?"−":"+")+Math.abs(d);
      buttons+=group(u,303,mark+text(0,34,tick,match?"rust":"",25)+
        '<rect class="focus" x="-30" y="-47" width="60" height="102" rx="12"/>',
        button("probe-"+(d+4),"Test "+offsetLabel(d))+` aria-pressed="${match}"`);
    }
    $("construction").innerHTML=guides+path("M25 303H575",ink,1.5);
    $("handles").innerHTML=buttons;
    if (focus?.startsWith("probe-")) $("handles").querySelector('[data-key="'+focus+'"]')?.focus({preventScroll:true});
    $("lens").innerHTML=
      text(300,29,`x = 2<tspan dy="-12" font-size="22">${e}</tspan><tspan dy="12"> = ${x.toLocaleString("en-US")}</tspan>`,"accent",34)+
      `<g id="dimensions">${measure(-1,left)}${measure(1,right)}</g>`+
      text(300,387,`${label} = ${exact.toLocaleString("en-US")}`,"rust",27);
    animate(join?3600:ms,f=>{
      pitch=f===1 ? right : before*(right/before)**f;
      if (join) {
        for (const id of ["construction","handles","lens"]) $(id).setAttribute("opacity",clamp((f-.9)*11));
        if (f<.9) {
          $("branches").innerHTML=joinRows(f);
          return;
        }
      }
      $("branches").innerHTML=scallops(300,y,rulerUnit,pitch);
      const opacity=before===right?1:clamp(4*f-3);
      $("dimensions").setAttribute("opacity",opacity);
      const onDot=exact===n.value;
      $("flights").innerHTML=group(px,y,circle(0,0,12,onDot?"none":paper,orange,2.6),
        `opacity="${opacity}"`);
    });
  }

  // Leaves stay fixed across the pentagon. Internal nodes sit over the
  // middle of their leaf interval, with the root nearest the number line.
  function showRounding(index, step, result) {
    cancelAnimationFrame(frame);
    const zoom=lastView==="spacing" && index===0 && step===0 && !reduced();
    const x=result.exact-3n, print=n=>small(n,x);
    const s=result.steps[step], large=s.sum>=x, y=337;
    const base=large?x:0n, unit=large?2:1;
    const project=n=>48+Number(n-base)*168/unit;
    const loc=project(s.sum), target=project(s.value);
    const focus=document.activeElement?.dataset.key;
    prepare("detail",`Tree ${Sums.names[index]}. Addition ${step+1}. ${print(s.a)} plus ${print(s.b)}. Choose a node to replay it or a vertex to change trees.`);
    const coords={};
    const leaf=i=>42+102*i;
    let tree="", wires="", keys="";
    for (let i=0;i<4;i++) {
      const p=coords["l"+i]=[leaf(i),30];
      tree+=group(...p,circle(0,0,23,i?"#fff0df":"#eeeef1",i?orange:ink,2)+
        text(0,0,i?"1":"x",i?"rust":"math",28));
    }
    const stored=op=>{
      const v=print(op.value), w=v.length===1?24:51;
      const color=op===s?blue:"#e7edfb";
      const shape=`<rect x="${-w}" y="-23" width="${2*w}" height="46" rx="23" fill="${color}" stroke="${blue}" stroke-width="2"/>`;
      const ring=op===s?`<rect x="${-w-6}" y="-29" width="${2*w+12}" height="58" rx="29" fill="none" stroke="${blue}" stroke-width="1.5"/>`:"";
      const delta=op.error?group(op.t.first===0?-w-19:w+19,0,
        circle(0,0,20,orange,paper,2)+text(0,0,signed(op.error),"light",23)):"";
      return ring+shape+text(0,0,v,op===s?"light":"accent",26)+delta;
    };
    const pulse=[];
    result.steps.forEach((op,i)=>{
      const t=op.t;
      const u=(leaf(t.first)+leaf(t.last))/2;
      const v=216-62*(4-(t.last-t.first+1));
      coords[t.id]=[u,v];
      for (const child of [t.left,t.right]) {
        const [a,b]=coords[child.id];
        const d=`M${a} ${b}L${u} ${v}`;
        wires+=path(d,i<=step?blue:"#8793aa",i===step?3:1.8,i>step?'stroke-dasharray="5 5"':"");
        if (i===step) pulse.push([a,b]);
      }
      const plus=circle(0,0,23,paper,i===step?blue:"#8793aa",2)+text(0,0,"+","accent",32);
      const active=`<g id="adding">${circle(0,0,29,"none",blue,1.5)}${plus}</g><g id="returned"></g>`;
      tree+=group(u,v,i===step?active:i<step?stored(op):plus);
      keys+=group(u,v,circle(0,0,31,"none","none",1,"focus"),
        button("step-"+i,`Replay addition ${i+1}, ${print(op.a)} plus ${print(op.b)}`)+` aria-pressed="${i===step}"`);
    });
    const [u,v]=coords[s.t.id];
    // Send the active sum around pending nodes, never through the tally.
    const bend=u<196?12:352;
    const route=step===2 ? `M${u} ${v} C${u} 271 ${loc} 255 ${loc} ${y}` :
      `M${u} ${v} Q${bend} ${v+30} ${bend} 231 C${bend} 277 ${loc} 242 ${loc} ${y}`;
    $("construction").innerHTML=wires+path(route,s.tie?orange:blue,2,
      'id="descent" opacity=".65" stroke-dasharray="4 6"');
    const descent=$("descent"), length=descent.getTotalLength();
    $("vertices").innerHTML=tree;
    const pent=positions.map(([a,b])=>[489+(a-300)*.408,103+(b-209)*.422]);
    let map=path("M"+pent.map(p=>p.join(" ")).join("L")+"Z",blue,2,'style="fill:#244cc209"');
    pent.forEach(([a,b],i)=>{
      map+=group(a,b,circle(0,0,25,i===index?blue:paper,blue,2)+text(0,0,Sums.names[i],i===index?"light":"accent",25));
      keys+=group(a,b,circle(0,0,31,"none","none",1,"focus"),
        button("shape-"+i,`Tree ${Sums.names[i]}, ${Sums.expression(Sums.trees[i],["x",1,1,1])}`)+` aria-pressed="${i===index}"`);
    });
    $("map").innerHTML=map+text(489,102,"TREE","tiny",18)+
      text(456,223,"Error so far","label",21)+'<g id="runningError"></g>';
    $("handles").innerHTML=keys;
    if (focus) $("handles").querySelector(`[data-key="${focus}"]`)?.focus({preventScroll:true});

    let ruler="", integers=path(`M25 ${y}H575`,ink,1.8);
    for(let i=0;i<4;i++){
      const value=base+BigInt(i*unit), px=project(value);
      if (!large) integers+=path(`M${px} ${y-9}v18`,ink,1.5)+circle(px,y,5,ink);
      ruler+=text(px,y+30,print(value),"",25);
      if (large) ruler+=text(px,y+57,i%2?"odd":"even","label",18);
    }
    if (!large) {
      $("branches").innerHTML=integers;
      ruler+=text(300,y+58,"Integer scale","label",18);
    }
    const mark=s.tie?circle(loc,y,8,paper,orange,2.5)+text(loc,y+30,print(s.sum),"rust",24):"";
    $("lens").innerHTML=ruler+`<g id="requested">${mark}</g>`;
    const opacity=(id,t)=>$(id).setAttribute("opacity",t);
    const track=`M${loc} ${y}Q${(target+loc)/2} ${y-72} ${target} ${y}`;
    const error=total=>text(555,223,signed(total),total?"rust":"accent",26);
    const answer=stored(s);
    let wasSettled, wasZoom, wasReturned;
    // The entrance from the previous figure is separate from the
    // three additions. Seeking to a time always shows the same sum.
    function draw(t) {
      const z=clamp(1+t*4);
      if (large && z!==wasZoom) {
        $("branches").innerHTML=scallops(mix(300,48,z),mix(spacingY,y,z),mix(rulerUnit,84,z),mix(pitch,2,z));
        wasZoom=z;
      }
      for (const id of ["construction","map","vertices","lens"]) opacity(id,z);
      const snap=clamp((t-.58)/.19), settled=t>=.77;
      if (settled!==wasSettled) {
        $("runningError").innerHTML=error(s.accumulated-(settled?0n:s.error));
        wasSettled=settled;
      }
      const returned=t>=.94;
      if (returned!==wasReturned) {
        opacity("adding",returned?0:1);
        $("returned").innerHTML=returned?answer:"";
        wasReturned=returned;
      }
      opacity("requested",t>=.37?1:0);
      let motion="";
      if (z<1) {
        motion=circle(mix(300+selected*rulerUnit,loc,z),mix(spacingY,y,z),11,paper,orange,2.5);
      } else if (t<.16) {
        for (const p of pulse) motion+=circle(...lerp(p,[u,v],t/.16),7,blue,paper,2);
      } else if (t<.37) {
        const p=descent.getPointAtLength(length*(t-.16)/.21);
        motion=circle(p.x,p.y,9,s.tie?orange:blue,paper,2);
      } else {
        if (s.tie && snap>0) motion+=path(track,orange,2,'stroke-dasharray="3 4"');
        const px=mix(loc,target,snap), py=s.tie?y-144*snap*(1-snap):y;
        motion+=circle(px,py,11,settled?blue:s.tie?orange:blue,paper,2)+
          circle(px,py,16,"none",settled||!s.tie?blue:orange,1.5);
        if (settled && t<.94) {
          const back=(t-.77)/.17;
          const p=descent.getPointAtLength(length*(1-back));
          motion+=circle(p.x+(target-loc)*(1-back)**3,p.y,9,blue,paper,2);
        }
      }
      $("flights").innerHTML=motion;
      return {arrived:t>=.37,settled};
    }
    return {draw,zoom};
  }

  function showLedger(index,result, ms) {
    prepare("detail","Step errors and their sum for "+Sums.names[index]);
    const p=result.exact/2n-6n;
    const print=n=>p<1000n ? String(n) :
      n>=2n*p?"2M + "+(n-2n*p):n>=p?n===p?"M":"M + "+(n-p):String(n);
    let html=text(300,30,"Tree "+Sums.names[index]+"   ·   "+Sums.expression(Sums.trees[index],["a","b","c","d"]),"",28);
    html+=text(300,74,"M = "+p,"label");
    html+=text(133,117,"ADDITION","tiny")+text(353,117,"RESULT","tiny")+text(514,117,"ERROR","tiny");
    result.steps.forEach(({a,b,value,error},i)=>{
      const y=163+i*63;
      const operand=n=>p>=1000n && n>p?"("+print(n)+")":print(n);
      html+=group(0,y,path("M23 -31H577","#a7b1c3")+
        text(132,0,operand(a)+" + "+operand(b),"",22)+text(253,0,"→","label",21)+
        text(353,0,print(value),"",22)+text(514,0,signed(error),error?"rust":"accent",24));
    });
    html+=path("M23 321H577",ink,1.5)+text(130,359,"TOTAL ERROR","tiny")+
      text(514,359,signed(result.error),"accent",30);
    $("lens").innerHTML=html;
    animate(ms,f=> {
      $("lens").querySelectorAll("g").forEach((g,i)=>{
        const t=Math.max(0,Math.min(1,3*f-i));
        g.setAttribute("opacity",t);
      });
    });
  }
  return {showCalls,showSum,showRotation,previewRotation,showMap,showGrid,showSpacing,nearestProbe,offsetLabel,showRounding,showLedger,small,signed,reduced};
})();
