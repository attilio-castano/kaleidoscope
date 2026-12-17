// Expand the recorded calls into distinct environments. No expression is
// evaluated here. Each event gets its own position in the history.
const Execution=(()=>{
  const records=typeof module==="undefined"?FibFrames:require("./frames.js");
  const sums=typeof module==="undefined"?Sums:require("../passage/sums.js");
  function trace(input) {
    const calls=[],steps=[];
    let leaf=0;
    function visit(n,parent=null) {
      const c={n,id:calls.length,parent,children:[],start:steps.length,depth:parent?parent.depth+1:0};
      calls.push(c);
      steps.push({call:c,id:13,enter:true});
      for(const [id,value] of records[n]) {
        if(id==="call") c.children.push(visit(value,c));
        else if([2,6,7,10,11,13].includes(id)) steps.push({call:c,id,value});
      }
      c.finish=steps.length-1;
      c.value=steps[c.finish].value;
      c.column=c.children.length?(c.children[0].column+c.children[1].column)/2:leaf++;
      return c;
    }
    const root=visit(input);
    return {root,steps,calls,leaves:leaf};
  }

  // The exact positive integers in the two addition trees must stay
  // exact until the selected binary64 operation rounds them.
  function advance(x,group) {
    function add(a,b) {
      const exact=a+b;
      return {a,b,exact,...sums.round(exact,53)};
    }
    const first=group?add(1n,1n):add(x,1n);
    const last=group?add(x,first.value):add(first.value,1n);
    return {first,last,branch:Number(sums.observe(x,last.value))};
  }
  return {trace,advance};
})();
if(typeof module!=="undefined") module.exports=Execution;
