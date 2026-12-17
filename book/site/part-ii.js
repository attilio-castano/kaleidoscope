(() => {
  const $=id=>document.getElementById(id);
  const figure=$("fork");
  const buttons=[...document.querySelectorAll(".supply button")];
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  const group=figure.querySelector(".particles");
  const note=document.querySelector(".comparison");
  $("ticks").innerHTML=Array.from({length:120},(_,i)=>
    `<path d="M300 27v${i%5?5:12}" transform="rotate(${i*3} 300 260)"/>`).join("");
  function trace(id,delay,ms) {
    const path=$(id);
    const dot=document.createElementNS(figure.namespaceURI,"circle");
    dot.setAttribute("r","7");
    group.append(dot);
    const frames=Array.from({length:48},(_,k)=>{
      const {x,y}=path.getPointAtLength(k/47*path.getTotalLength());
      return {transform:`translate(${x}px,${y}px)`,opacity:k&&k<47?1:0};
    });
    dot.animate(frames,{duration:ms,delay,fill:"both",easing:"ease-in-out"}).onfinish=()=>dot.remove();
  }
  function show(i) {
    const ready=i!==0;
    group.replaceChildren();
    buttons.forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
    figure.classList.toggle("running",ready);
    const row=Compiled[0].rows[i===1?0:2];
    const value=s=>!ready?"?":i===1?s:`x + ${BigInt(s)-BigInt(row[0])}`;
    $("argument").textContent=["x","4","2⁵³"][i];
    $("interpreted").textContent=value(row[1]);
    $("executed").textContent=value(row[2]);
    $("agreement").textContent=!ready?"?":row[1]===row[2]?"=":"≠";
    note.firstElementChild.textContent=ready?"Two routes, one answer":"One route can start now";
    note.lastElementChild.textContent=ready?
      `Both return ${BigInt(row[1]).toLocaleString("en-US")}. The instructions stayed the same.`:
      "The compiler can write the additions. Give both routes an input.";
    figure.setAttribute("aria-label",note.innerText);
    for(const id of ["interpreted","executed","agreement"]) $(id).getAnimations().forEach(a=>a.cancel());
    if(still.matches)return;
    if(ready) {
      for(const id of ["send","supply"]) trace(id,0,680);
      for(const id of ["left","right"]) trace(id,650,1040);
      for(const id of ["interpreted","executed","agreement"])
        $(id).animate([{opacity:0},{opacity:1}],{duration:330,delay:id==="agreement"?1520:870,fill:"backwards"});
    } else {
      trace("compile",0,720);
      trace("ready",700,460);
    }
  }
  buttons.forEach((b,i)=>b.onclick=()=>show(i));
  show(0);
})();
