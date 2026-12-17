(() => {
  for (const code of document.querySelectorAll("article pre > code")) {
    const pre=code.parentElement;
    const name=code.className.split("-")[1];
    if (!["sh","mojo","mlir"].includes(name)) continue;
    const box=document.createElement("div");
    box.className="sample";
    box.innerHTML=`<div>${name==="mojo"?"Mojo":name==="mlir"?"MLIR":"Terminal"}<button>Copy</button></div>`;
    pre.replaceWith(box);
    box.append(pre);
    const button=box.querySelector("button");
    button.onclick=async()=>{
      try {
        await navigator.clipboard.writeText(code.textContent.trimEnd());
        button.textContent="Copied";
      } catch {
        const range=document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        button.textContent="Selected";
      }
      setTimeout(()=>button.textContent="Copy",1800);
    };
  }
  const links=[...document.querySelectorAll("aside nav a")];
  const headings=links.map(a=>document.getElementById(a.hash.slice(1)));
  function locate() {
    const index=headings.findLastIndex(h=>h.getBoundingClientRect().top<innerHeight*.35);
    links.forEach((a,i)=>{
      if (i===index) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  }
  addEventListener("scroll",locate,{passive:true});
  locate();
})();
