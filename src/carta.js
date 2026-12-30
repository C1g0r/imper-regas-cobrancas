// Gera a carta de cobrança com a mesma disposição do modelo (M = modelo local).
function letterPdf(M,c,f,iso){
  const br=d=>d.split('-').reverse().join('.'),money=v=>v.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+,)/g,'.');
  const lat=s=>String(s).replace(/€/g,'\x80').replace(/[\u00a0\u202f]/g,' ').replace(/[–—]/g,'-').replace(/[^\x20-\xff]/g,'?');
  const esc_=s=>lat(s).replace(/[\\()]/g,'\\$&');
  const fonts=M.fonts,width=(font,s,size)=>[...lat(s)].reduce((w,ch)=>w+(font.widths[ch.charCodeAt(0)-font.first]||500),0)*size/1000;
  const F=n=>fonts.find(x=>x.name===n);
  const text=(x,y,s,n='F1',size=8)=>`BT /${n} ${size} Tf 0 0 0 rg 1 0 0 1 ${x.toFixed(3)} ${y.toFixed(4)} Tm (${esc_(s)}) Tj ET\n`;
  const right=(edge,y,s,n='F1',size=8)=>text(edge-width(F(n),s,size),y,s,n,size);
  const PER=16,pages=[];for(let i=0;i<Math.max(1,c.docs.length);i+=PER)pages.push(c.docs.slice(i,i+PER));
  const content=pages.map((docs,p)=>{
    let s=M.fixed+text(70.75,620.7828,br(iso),'F1',10);
    [f.nome||c.name,f.morada,f.cp,f.localidade].forEach((t,i)=>{if(t){const max=240,size=Math.min(9,9*max/width(F('F1'),t,9));s+=text(307.75,[725.8968,712.3968,699.6468,686.8968][i],t,'F1',size)}});
    docs.forEach((d,i)=>{
      const y=515.1888-15*i,m=d.desc.match(/^(.*?)\s+(\d+)$/)||[0,d.desc,''];
      const due=d.due.split('.').reverse().join('-'),idade=Math.round((Date.parse(iso)-Date.parse(due))/864e5);
      s+=text(46.75,y,m[1])+right(231.155,y,m[2])+text(236.5,y,d.em)+text(313,y,d.due)+right(429.846,y,String(idade))+right(541.7,y,money(d.val));
    });
    if(p===pages.length-1)s+=M.closing+right(536.8,254.7978,money(c.total)+' €','F2',10);
    return s+M.foot+right(541.7,31.9998,`Página ${p+1} de ${pages.length}`,'F1',7);
  });
  const obj=['<</Type/Catalog/Pages 2 0 R>>',''];
  const add=o=>(obj.push(o),obj.length+' 0 R');
  const stream=(dict,data)=>`<<${dict}/Length ${data.length}>>\nstream\n${data}\nendstream`;
  const res=fonts.map(t=>{
    const fd=add(`<</Type/FontDescriptor/FontName/${t.fd.name}/Flags ${t.fd.flags}/FontBBox[${t.fd.bbox}]/ItalicAngle ${t.fd.italic}/Ascent 1000/Descent -300/CapHeight 1000/StemV 100>>`);
    return `/${t.name} `+add(`<</Type/Font/Subtype/TrueType/BaseFont/${t.base}/FirstChar ${t.first}/LastChar ${t.first+t.widths.length-1}/Widths[${t.widths.join(' ')}]/Encoding<</Type/Encoding/BaseEncoding/WinAnsiEncoding/Differences[128/Euro]>>/FontDescriptor ${fd}>>`);
  }).join('');
  const img=add(stream(`/Type/XObject/Subtype/Image/Width ${M.w}/Height ${M.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,atob(M.img)));
  const kids=content.map(s=>{const n=add(stream('',s));return add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.274 841.889]/Resources<</Font<<${res}>>/XObject<</Im14 ${img}>>>>/Contents ${n}>>`)});
  obj[1]=`<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`;
  let out='%PDF-1.4\n';
  const off=obj.map((o,i)=>{const at=out.length;out+=`${i+1} 0 obj\n${o}\nendobj\n`;return at});
  const x=out.length;
  out+=`xref\n0 ${obj.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${obj.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(out,ch=>ch.charCodeAt(0)&255);
}
