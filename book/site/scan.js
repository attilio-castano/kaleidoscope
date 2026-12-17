// A replay of syntax/lexer.mojo. Positions are UTF-8 byte boundaries.
// The text stays in the source. Each token stores just its kind and interval.
function traceLexer(source) {
  const encoder=new TextEncoder();
  const data=encoder.encode(source);
  const decoder=new TextDecoder();
  const slice=(a,b)=>decoder.decode(data.subarray(a,b));
  const cells=[];
  let offset=0;
  for (const c of source) {
    const width=encoder.encode(c).length;
    cells.push({text:c,start:offset,end:offset+width});
    offset+=width;
  }

  const steps=[], tokens=[];
  let start=0, i=0;
  function record(action,line,extra={}) {
    steps.push({action,line,start,i,count:tokens.length,...extra});
  }
  function take(action,line) {
    i++;
    record(action,line);
  }
  function emit(kind) {
    tokens.push({kind,start,end:i});
    record(kind==="end"?"end":"emit",kind==="end"?118:116);
  }
  function fail(at,message,line) {
    record("error",line,{at,message});
  }
  const digit=c=>c>=48 && c<=57;
  const letter=c=>c===95 || (c>=65 && c<=90) || (c>=97 && c<=122);
  const words=["def","if","then","else"];
  record("start",85);
  while (i<data.length) {
    start=i;
    const c=data[i];
    if ([32,9,10,13].includes(c)) {
      take("space",89);
    } else if (c===35) {
      // The Mojo loop walks bytes. Display a whole comment in a single step.
      while (i<data.length && data[i]!==10) i++;
      record("comment",93);
    } else if (letter(c)) {
      take("letter",99);
      while (letter(data[i]) || digit(data[i])) take("letter",101);
      // Looking at the delimiter leaves i unchanged. Only the complete
      // spelling goes to _word, even if a prefix already spells a keyword.
      record("boundary",100);
      emit(words.includes(slice(start,i))?"keyword":"name");
    } else if (digit(c) || c===46) {
      let point=false;
      while (i<data.length) {
        if (data[i]===46) {
          if (point) {
            fail(i,"second decimal point",69);
            break;
          }
          point=true;
        } else if (!digit(data[i])) break;
        take("decimal",73);
      }
      if (steps.at(-1).action==="error") break;
      if (point && i===start+1) {
        fail(start,"expected a digit in the decimal",75);
        break;
      }
      emit("number");
    } else {
      if (c>=128) {
        fail(i,"expected an ASCII token",108);
        break;
      }
      i++;
      const symbol=slice(start,i);
      if (!"+-*/<(),;".includes(symbol)) {
        fail(start,`unexpected character '${symbol}'`,112);
        break;
      }
      record("symbol",109);
      emit("symbol");
    }
  }
  if (steps.at(-1).action!=="error") {
    start=i;
    emit("end");
  }
  return {cells,steps,tokens,slice,length:data.length};
}
if (typeof module!=="undefined") module.exports=traceLexer;
