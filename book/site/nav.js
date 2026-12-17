// Shared navigation, including when the book is opened directly from disk.
(() => {
  const root=new URL("../../",document.currentScript.src);
  const url=path=>new URL(path,root).href;
  const home=url("index.html");
  const pages=[
    ["I","Building a language","part-i.html"],
    ["+","Follow the plus","01-lexer.html#plus"],
    ["01","Where does a word end?","01-lexer.html"],
    ["02","Where does the multiplication belong?","02-parser.html"],
    ["↳","The universal property","02-parser.html#the-universal-property"],
    ["03","Which expressions run?","03-interpreter.html"],
    ["↳","The shape of a sum","03-interpreter.html#study"]
  ];
  const compiler=[
    ["II","Building a compiler","part-ii.html"],
    ["04","What can we do without knowing x?","04-mlir.html"],
    ["↳","Can we make the square commute?","04-mlir.html#can-we-make-the-square-commute"]
  ];
  const parts=["Preserving structure","Deriving a compiler","How do we know we’re right?"];
  const romans=["III","IV","V"];
  const current=href=>href===location.href.split("#")[0]?' aria-current="page"':"";
  const links=pages=>pages.map(([no,title,file])=>{
    const href=url("book/"+file);
    return `<a href="${href}"${current(href)}><span>${no}</span>${title}</a>`;
  }).join("");
  const items=links(pages),second=links(compiler);
  const future=parts.map((title,i)=>`<a href="${home}#part-${i+3}"><span>${romans[i]}</span>${title}</a>`).join("");
  const menu=document.createElement("dialog");
  menu.id="book-menu";
  menu.setAttribute("aria-label","Book contents");
  menu.innerHTML=`<div><div class="menu-title"><a href="${home}">Kaleidoscope in Mojo</a><button aria-label="Close contents">×</button></div>
    <nav aria-label="All chapters">
    ${items}${second}
    <h3>Forthcoming</h3>${future}
    <h3>Explore</h3>
    <a href="${url("book/language.html")}"><span>¶</span>Language reference</a>
    <a href="${home}#investigations"><span>↗</span>Investigations</a>
    </nav></div>`;
  document.body.append(menu);
  menu.addEventListener("click",e=>{
    if(e.target===menu || e.target.closest("a,button")) menu.close();
  });
  const mast=document.querySelector("[data-book]");
  if(mast) {
    const page=mast.dataset.book, part=url("book/part-i.html");
    mast.innerHTML=`<div class="bar">
      <a class="wordmark" href="${home}"><img src="${url("book/passage/mark.svg")}" width="37" height="37" alt="">Kaleidoscope</a>
      <nav aria-label="Book">
        <a href="${home}"${current(home)}>Overview</a>
        <a href="${part}"${page==="part"?' aria-current="page"':""}>Part I</a>
        <a href="${url("book/part-ii.html")}"${page==="compiler"?' aria-current="page"':""}>Part II</a>
        <a href="${home}#investigations">Investigations</a>
      </nav>
      <button data-contents aria-haspopup="dialog">Contents <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true"><path d="M1 3H19M1 9H19M1 15H13" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></button></div>`;
  }
  document.addEventListener("click",e=>{
    const open=e.target.closest("[data-contents]");
    if(!open) return;
    document.dispatchEvent(new Event("bookmenuopen"));
    menu.showModal();
    menu.querySelector("button").focus({preventScroll:true});
    menu.scrollTop=0;
  });
  document.querySelectorAll("[data-chapters]").forEach(el=>el.innerHTML=el.dataset.chapters==="2"?second:items);
})();
