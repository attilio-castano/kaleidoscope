// The browser follows expression() for the arithmetic examples in Chapter 2.
// It uses Chapter 1's scanner. Node ids are append positions, never token ids.
const Trees=(()=>{
  const scan=typeof module==="undefined"?traceLexer:require("./scan.js");
  const precedence={"<":1,"+":2,"-":2,"*":3,"/":3};
  function parse(source,increment=1) {
    const lexer=scan(source), problem=lexer.steps.at(-1);
    if(problem.action==="error") throw Error(problem.message);
    const tokens=lexer.tokens.map(t=>lexer.slice(t.start,t.end));
    if(tokens.at(-2)!==";") tokens.splice(-1,0,";");
    const nodes=[], steps=[], stack=[];
    let pos=0;
    const current=()=>tokens[pos];
    function step(action,extra={}) {
      steps.push({action,pos,stack:[...stack],count:nodes.length,...extra});
    }
    function append(text,at,children=[]) {
      const id=nodes.length;
      nodes.push({text,at,children,id});
      step("append",{id});
      return id;
    }
    function primary() {
      const text=current(), at=pos;
      if(text==="(") {
        pos++;
        const inside=expression(1);
        if(current()!==")") throw Error("Close the parentheses.");
        pos++;
        return inside;
      }
      if(!["number","name"].includes(lexer.tokens[pos]?.kind)) {
        const previous=tokens[pos-1];
        throw Error(Object.hasOwn(precedence,previous)?
          `expected an expression after '${previous}'`:"expected an expression");
      }
      pos++;
      return append(text,at);
    }
    function expression(minimum) {
      stack.push(minimum);
      step("enter");
      let left=primary();
      while(Object.hasOwn(precedence,current())) {
        const op=current(), at=pos, power=precedence[op];
        if(power<minimum) {
          step("stop",{power});
          break;
        }
        step("take",{power,next:power+increment});
        pos++;
        const right=expression(power+increment);
        left=append(op,at,[left,right]);
      }
      step("return",{id:left});
      stack.pop();
      return left;
    }
    const root=expression(1);
    if(current()!==";" || pos!==tokens.length-2) throw Error("Check the parentheses and operators.");
    return {source,tokens,nodes,steps,root};
  }

  // Each reading specifies its leaves and how to join two answers.
  // Rebuilding really returns a tree, independent of the numbered storage.
  const algebras={
    evaluate:{
      leaf:(s,x)=>s==="x"?x:Number(s),
      join:(op,a,b)=>{
        switch(op) {
          case "+":return a+b;
          case "-":return a-b;
          case "*":return a*b;
          case "/":return a/b;
          case "<":return Number(a<b);
        }
      }
    },
    print:{
      leaf:s=>s==="x"?s:Number(s).toFixed(1),
      join:(op,a,b)=>`(${a} ${op} ${b})`
    },
    count:{leaf:()=>0,join:(_,a,b)=>1+a+b},
    rebuild:{leaf:text=>({text}),join:(text,left,right)=>({text,left,right})}
  };
  function read(tree,mode,x=2,id=tree.root) {
    const {leaf,join}=algebras[mode];
    const {text,children}=tree.nodes[id];
    if(!children.length) return leaf(text,x);
    const [l,r]=children;
    return join(text,read(tree,mode,x,l),read(tree,mode,x,r));
  }
  // Test a proposed assignment to one parent, holding its children fixed.
  function square(tree,id,mode,x,change=false) {
    const {text,children:[l,r]}=tree.nodes[id];
    const a=read(tree,mode,x,l), b=read(tree,mode,x,r);
    const bottom=algebras[mode].join(text,a,b);
    let top=read(tree,mode,x,id);
    if(change) {
      const other=text==="-"?"+":"-";
      if(mode==="rebuild") top={...top,text:other};
      else if(mode==="print") top=`(${a} ${other} ${b})`;
      else top++;
    }
    return {a,b,top,bottom,agrees:JSON.stringify(top)===JSON.stringify(bottom)};
  }
  const row=n=>n.children.length?`#${n.children[0]} ${n.text} #${n.children[1]}`:
    n.text==="x"?"x":Number(n.text).toFixed(1);
  return {parse,read,square,row,precedence};
})();
if(typeof module!=="undefined") module.exports=Trees;
