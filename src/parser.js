function parseReport(pages){
  const num=s=>parseFloat(s.replace(/\s/g,'').replace(',','.'));
  const out={clients:[],date:'',printedTotal:null,company:'IMPERREGAS'};
  const cols=[80,250,310,345,392,450,486,580];
  let cur=null,prev='';
  for(const items of pages){
    const lines=[];
    items.filter(i=>i.s.trim()&&i.s.trim()!=='.').sort((a,b)=>b.y-a.y||a.x-b.x).forEach(i=>{
      let l=lines[lines.length-1];
      if(!l||Math.abs(l.y-i.y)>3){l={y:i.y,it:[]};lines.push(l)}
      l.it.push(i);
    });
    for(const l of lines){
      l.it.sort((a,b)=>a.x-b.x);
      const t=l.it.map(i=>i.s.trim()).join(' ').replace(/(^|\s)\.(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
      let m;
      if((m=t.match(/^(\d{2}\.\d{2}\.\d{4}) \d{2}:\d{2}:\d{2}/))){out.date=m[1];continue}
      if(/^(Licenciado|Emissão|EEmm|IIMM|AAgg|IMPERREGAS|Agenda)/.test(t))continue;
      if(/^\d{2}\.\d{2}\.\d{4} /.test(t)&&cur){
        const c=Array.from({length:9},()=>[]);
        l.it.forEach(i=>{let k=cols.findIndex(v=>i.x<v);c[k<0?8:k].push(i.s.trim())});
        const [em,desc,val,age,,due,late,seller]=c.map(a=>a.join(' ').replace(/(^| )\.(?= |$)/g,'').trim());
        cur.docs.push({em,desc,val:num(val),age:num(age||'0'),due,late:num(late||'0'),seller});
        continue;
      }
      if(/^TOTAL GLOBAL/.test(t)){if((m=t.match(/NÃO REGULARIZADO \( ?(-?[\d ]+,\d{2})/)))out.printedTotal=num(m[1]);cur=null;continue}
      if(/^TOTAL/.test(t)){if(cur&&(m=t.match(/(-?\d[\d ]*,\d{2})/)))cur.printed=num(m[1]);continue}
      if((m=t.match(/^Contacto ?: ?(.*?)\/Tlf\.: ?(.*)$/))){
        const n=prev.match(/\(nº ?(\d+)\)/);
        cur={name:prev.replace(/\s*\(nº ?\d*\)?\s*$/,'').trim(),num:n?n[1]:'',contact:m[1].trim(),phone:m[2].trim(),docs:[],printed:null};
        out.clients.push(cur);continue;
      }
      if(t)prev=t;
    }
  }
  out.clients.forEach(c=>c.total=Math.round(c.docs.reduce((s,d)=>s+d.val,0)*100)/100);
  return out;
}
if(typeof module!=='undefined')module.exports=parseReport;
