// The editable desk accepts one expression with parameter x. Reuse the
// scanner and parser from Chapters 1 and 2. No source is executed as JS.
const Emission=(()=>{
  const trees=typeof module==="undefined"?Trees:require("./trees.js");
  const operations={"+":"addf","-":"subf","*":"mulf","/":"divf"};
  function literal(n) {
    if(!Number.isFinite(n))throw Error("That literal is outside the finite range.");
    if(Number.isInteger(n)&&n<1000000)return n+".0";
    const bits=new DataView(new ArrayBuffer(8));
    bits.setFloat64(0,n);
    return "0x"+bits.getBigUint64(0).toString(16);
  }
  function compile(source,name="f") {
    if(source.length>64) throw Error("Keep this expression to 64 characters.");
    if(/[;#]/.test(source)) throw Error("Enter just the expression after the parameter list.");
    const tree=trees.parse(source);
    const rows=[],names=[];
    function emit(node,op,args,body) {
      const result="%"+rows.length;
      rows.push({node,op,args,result,line:result+" = arith."+body});
      return result;
    }
    for(const {id,text,children} of tree.nodes) {
      if(!children.length) {
        if(text==="x") names.push("%x");
        else {
          if(!/^[\d.]+$/.test(text))throw Error("The only parameter here is x.");
          names.push(emit(id,"constant",[],`constant ${literal(Number(text))} : f64`));
        }
      } else {
        const args=children.map(i=>names[i]);
        if(text==="<") {
          const bit=emit(id,"cmpf",args,`cmpf olt, ${args.join(", ")} : f64`);
          names.push(emit(id,"uitofp",[bit],`uitofp ${bit} : i1 to f64`));
        } else {
          const op=operations[text];
          names.push(emit(id,op,args,`${op} ${args.join(", ")} : f64`));
        }
      }
    }
    const result=names[tree.root];
    const lines=[`func.func @${name}(%x: f64) -> f64 {`,...rows.map(r=>"  "+r.line),`  return ${result} : f64`,"}"];
    const moduleText="module {\n"+lines.map(s=>"  "+s).join("\n")+"\n}";
    return {tree,rows,names,result,moduleText};
  }
  function run(program,x) {
    const values=new Map([["%x",x]]);
    for(const {result,node,args,op} of program.rows) {
      const [a,b]=args.map(key=>values.get(key));
      let n;
      switch(op) {
        case "constant": n=Number(program.tree.nodes[node].text); break;
        case "addf": n=a+b;break;
        case "subf": n=a-b;break;
        case "mulf": n=a*b;break;
        case "divf": n=a/b;break;
        case "cmpf": n=Number(a<b);break;
        case "uitofp": n=a;break;
        default: throw Error("Unknown instruction");
      }
      values.set(result,n);
    }
    return values;
  }
  return {compile,run};
})();
if(typeof module!=="undefined") module.exports=Emission;
