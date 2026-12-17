// Geometry shared by the opening and the journey of the plus sign.
// Give every returned one the same arc on the rim. Calls are in entry
// order. The additions are in return order, after both arguments.
function fibonacciMap(trace) {
  const {root}=trace;
  const points=[],additions=[];
  function visit(c,start,end) {
    const {parent,n,id,value,children}=c;
    const angle=(start+end)/2;
    const r=!parent?0:n<=2?222:25+197*(root.n-n)/(root.n-2);
    const site=!parent?"entry":parent.children[0]===c?"left":"right";
    const point={id,n,value,site,angle,r,parent:parent?.id??null};
    points.push(point);
    if(children.length) {
      const [left,right]=children;
      const split=start+(end-start)*left.value/value;
      visit(left,start,split);
      visit(right,split,end);
      point.rank=additions.length;
      additions.push({id,n,left:left.value,right:right.value,value});
    }
  }
  visit(root,-Math.PI/2,3*Math.PI/2);
  return {points,additions};
}

function radialBranch(parent,child) {
  const delta=child.r-parent.r;
  const a=parent.r?parent.angle:child.angle;
  const polar=(angle,r)=>[Math.cos(angle)*r,Math.sin(angle)*r];
  return [polar(a,parent.r),polar(a,parent.r+delta*.53),
    polar(child.angle,child.r-delta*.5),polar(child.angle,child.r)];
}

if(typeof module!=="undefined") module.exports={fibonacciMap,radialBranch};
