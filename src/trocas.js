// Exportações que voltam a importar-se (Excel, PDF, cópia) e atualização de fichas.
const pack=()=>b64(fflate.gzipSync(fflate.strToU8(JSON.stringify(S))));
const unpack=s=>JSON.parse(fflate.strFromU8(fflate.gunzipSync(Uint8Array.from(atob(s),c=>c.charCodeAt(0)))));
function merge(d){
  if(!d||!d.notes||!(d.tabs||d.report))throw new Error('o ficheiro não tem dados desta aplicação');
  d=fix(d);
  const have=new Set(S.tabs.map(t=>t.id));S.tabs.push(...d.tabs.filter(t=>!have.has(t.id)));
  S.tabs.sort((a,b)=>a.id.localeCompare(b.id));if(!S.tabs.some(t=>t.id===S.active))S.active=d.active;
  const sig=l=>[l.type,l.result,l.day||l.when,l.to||''].join('|');
  for(const [k,n] of Object.entries(d.notes)){
    const m=S.notes[k]||(S.notes[k]={phone:'',email:'',obs:'',log:[]});
    for(const f of ['phone','email','cc','ccpre','obs'])if(!m[f])m[f]=n[f]||'';
    if(!m.promise&&n.promise)m.promise=n.promise;
    if(n.reset&&!(m.reset>=n.reset))m.reset=n.reset;
    const got=new Set(m.log.map(sig));m.log.push(...(n.log||[]).filter(l=>!got.has(sig(l))));
  }
  S.levels={...(d.levels||{}),...(S.levels||{})};
  if(!S.deadline&&d.deadline)S.deadline=d.deadline;
  if(d.ccList)S.ccList=[...new Set([...(S.ccList||[]),...d.ccList])];
  for(const [k,n] of Object.entries(d.notes))if(n.await&&!S.notes[k].await)S.notes[k].await=n.await;
  const F=S.fichas||(S.fichas={});
  for(const [k,f] of Object.entries(d.fichas||{})){const own=F[k]||(F[k]={});for(const [a,v] of Object.entries(f))if(!own[a])own[a]=v}
  if(d.lista&&!S.lista)S.lista=d.lista;
  addNew(d.extra||[]);
}
function addNew(rows){
  const have=new Set([...lista().map(r=>norm(r[0])),...Object.values(saved()).map(f=>norm(f.nome))]);
  const fresh=rows.filter(r=>{const n=norm(r[0]);if(!n||have.has(n))return false;have.add(n);return true});
  if(fresh.length)S.extra=[...(S.extra||[]),...fresh];
  return fresh.length;
}
function allClients(){
  const F=saved(),have=new Set(Object.values(F).map(f=>norm(f.nome)));
  return [...Object.entries(F),...lista().filter(r=>{const n=norm(r[0]);if(have.has(n))return false;have.add(n);return true}).map(r=>[norm(r[0]),toFicha(r)])];
}
const clientsXlsx=()=>makeXlsx([['Fichas de clientes',[FIELDS.map(f=>f[1]),...allClients().map(([,f])=>f).sort((a,b)=>a.nome.localeCompare(b.nome,'pt')).map(f=>FIELDS.map(([k])=>String(f[k]??'')))],[10,16,52,44,20,22,10,15,15,40,30]]]);
function readRows(bytes){
  const z=fflate.unzipSync(bytes),xml=n=>new DOMParser().parseFromString(fflate.strFromU8(z[n]),'application/xml');
  const all=(e,n)=>[...e.getElementsByTagNameNS('*',n)],text=e=>all(e,'t').map(t=>t.textContent).join('');
  const shared=z['xl/sharedStrings.xml']?all(xml('xl/sharedStrings.xml'),'si').map(text):[];
  for(const name of Object.keys(z).filter(n=>/worksheets\/[^/]+\.xml$/.test(n)).sort()){
    const rows=all(xml(name),'row').map(r=>{const o=[];all(r,'c').forEach(c=>{
      const i=[...c.getAttribute('r').replace(/\d/g,'')].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1,v=all(c,'v')[0]?.textContent??'';
      o[i]=c.getAttribute('t')==='s'?shared[+v]:c.getAttribute('t')==='inlineStr'?text(c):v});return o});
    const head=rows[0]||[],at=FIELDS.map(([,label])=>head.indexOf(label));
    if(at[2]>=0&&at[3]>=0)return rows.slice(1).map(r=>Object.fromEntries(FIELDS.map(([k],i)=>[k,String(r[at[i]]??'').trim()]))).filter(f=>f.nome);
  }
  return null;
}
// Acrescenta clientes novos e preenche campos vazios; nunca substitui o que já está preenchido.
function addFichas(rows){
  const index=new Map(allClients().map(([id,f])=>[norm(f.nome),[id,f]]));
  let added=0,filled=0;const extra=[];
  for(const row of rows){
    const n=norm(row.nome);if(!n)continue;
    const [id,old]=index.get(n)||[n,null];
    const gain=Object.keys(row).filter(k=>row[k]&&!old?.[k]&&!(k==='pais'&&row[k]==='Portugal'));
    if(old&&!gain.length)continue;
    const v={...row,...Object.fromEntries(Object.entries(old||{}).filter(([,x])=>x))};
    if(!old&&!['num','nif','morada','localidade','cp','obs'].some(k=>row[k]))extra.push([row.nome,row.telefone,row.telemovel,row.email]);
    else (S.fichas||(S.fichas={}))[id]=v;
    index.set(n,[id,v]);old?filled++:added++;
  }
  if(extra.length)S.extra=[...(S.extra||[]),...extra];
  if(added||filled)save();
  return `Clientes importados: ${added} novos acrescentados, ${filled} com campos vazios preenchidos. O que já estava preenchido não foi alterado.`;
}
async function updateClients(f){
  if(/\.xlsx$/i.test(f.name)){
    const rows=readRows(new Uint8Array(await f.arrayBuffer()));
    if(!rows)throw new Error('este Excel não tem as colunas das fichas de clientes');
    const msg=addFichas(rows);if(cur())render();return msg;
  }
  let lines=[];
  if(/\.txt$/i.test(f.name))lines=(await f.text()).split(/\r?\n/);
  else{const doc=await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
    for(let i=1;i<=doc.numPages;i++){const c=await(await doc.getPage(i)).getTextContent();let y=null;for(const x of c.items){if(!x.str.trim())continue;if(y===null||Math.abs(x.transform[5]-y)>3){lines.push(x.str);y=x.transform[5]}else lines[lines.length-1]+=' '+x.str}}}
  if(!lines.some(l=>/Lista de Clientes|LLiiss/i.test(l)))throw new Error('este ficheiro não é a "Lista de Clientes" do PHC');
  const rows=parseClients(lines),added=addNew(rows);
  if(added)save();
  return `Fichas atualizadas: ${added} clientes novos acrescentados. ${rows.length-added} já existiam e não foram alterados.`;
}
async function recover(f){
  const bytes=new Uint8Array(await f.arrayBuffer());let data;
  if(/\.xlsx$/i.test(f.name)){
    const parts=[];
    for(const [n,u] of Object.entries(fflate.unzipSync(bytes)))if(/sharedStrings\.xml$|worksheets\/[^/]+\.xml$/.test(n))
      for(const m of fflate.strFromU8(u).matchAll(/IRD:(\d+):([A-Za-z0-9+\/=]+)/g))parts[+m[1]]=m[2];
    if(!parts.length)return updateClients(f);
    data=unpack(parts.join(''));
  }else if(/\.pdf$/i.test(f.name)){
    const m=fflate.strFromU8(bytes,true).match(/IRDATA\[([A-Za-z0-9+\/=]+)\]/);
    if(!m)throw new Error('este PDF não foi exportado por esta aplicação');
    data=unpack(m[1]);
  }else data=JSON.parse(fflate.strFromU8(bytes));
  merge(data);save();q='';filter='';render();
  return 'Dados recuperados e juntos aos que já tinha.';
}
const HEAD=['Nº','Cliente','Valor em dívida','Telefone','Chamadas','Email contactado','Envios de email','Carta','Nova notificação','Observações'];
function rowsOf(){
  return [...cur().report.clients].sort((a,b)=>a.name.localeCompare(b.name,'pt')).map(c=>{
    const n=S.notes[key(c)]||{},tries=(...t)=>(n.log||[]).filter(l=>t.includes(l.type)).map(l=>`${l.when} ${l.result}`).join(' | ');
    return [c.num,c.name,owed(c),phoneOf(c),tries('call','wa'),mailOf(c),tries('mail'),tries('letter'),legal(c)?'Contencioso':c.total<=0?'':wait(c)?`Em ${wait(c)} dias`:'Já pode',n.obs||''];
  });
}
function makeXlsx(sheets){
  const x=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const col=i=>String.fromCharCode(65+i);
  const sheet=(rows,widths)=>`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" style="3" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r,y)=>`<row r="${y+1}">${r.map((v,i)=>typeof v==='number'?`<c r="${col(i)}${y+1}" s="2"><v>${v}</v></c>`:`<c r="${col(i)}${y+1}" t="inlineStr" s="${y?3:1}"><is><t xml:space="preserve">${x(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  sheets=sheets.map(([n,rows,w])=>[n,sheet(rows,w)]);
  const ns='http://schemas.openxmlformats.org/',ct='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const files={
    '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${ct}worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets>${sheets.map(([n],i)=>`<sheet name="${n}" sheetId="${i+1}" ${n==='Dados'?'state="hidden" ':''}r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" applyFont="1"/><xf fontId="0" numFmtId="4" applyNumberFormat="1"/><xf fontId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`
  };
  sheets.forEach(([,s],i)=>files[`xl/worksheets/sheet${i+1}.xml`]=s);
  return fflate.zipSync(Object.fromEntries(Object.entries(files).map(([n,s])=>[n,fflate.strToU8(s)])));
}
function xlsx(){
  const docs=[['Cliente','Emissão','Descrição','Valor','Idade','Vencimento','Atraso','Vendedor']];
  cur().report.clients.forEach(c=>c.docs.forEach(d=>docs.push([c.name,d.em,d.desc,d.val,String(d.age),d.due,String(d.late),d.seller])));
  const data=pack().match(/.{1,30000}/g).map((p,i)=>[`IRD:${i}:${p}`]);
  return makeXlsx([['Clientes',[HEAD,...rowsOf()],[8,48,16,15,40,30,40,22,16,40]],['Documentos',docs,[48,12,28,14,8,12,8,20]],['Dados',data,[20]]]);
}
function reportPdf(){
  const clean=s=>String(s).replace(/[\u00a0\u202f]/g,' ').replace(/€/g,'\x80').replace(/[–—]/g,'-').replace(/[^\x20-\xff\x80]/g,'?').replace(/[\\()]/g,'\\$&');
  const lines=[],WIDE=128;
  const put=s=>{do{lines.push(s.slice(0,WIDE));s=s.length>WIDE?'      '+s.slice(WIDE):''}while(s)};
  rowsOf().forEach(r=>{
    const [num,name,total,tel,calls,mail,mails,letter,next,obs]=r,n=S.notes[num||name.toUpperCase()]||{};
    put(name.slice(0,60).padEnd(62)+eur(total).padStart(16)+'   '+next);
    if(n.log?.length||obs){
      if(tel||mail)put('      Telefone: '+(tel||'-')+'   Email: '+(mail||'-'));
      if(calls)put('      Chamadas: '+calls);if(mails)put('      Emails: '+mails);if(letter)put('      Carta: '+letter);if(obs)put('      Obs.: '+obs.replace(/\s+/g,' '));
    }
  });
  const obj=['<</Type/Catalog/Pages 2 0 R>>','','<</Type/Font/Subtype/Type1/BaseFont/Courier/Encoding/WinAnsiEncoding>>'],kids=[],PER=40,total=Math.ceil(lines.length/PER)||1;
  for(let p=0;p<total;p++){
    const body=['Imper Regas - Registo de contactos a clientes',`Mapa de ${cur().report.date} - Exportado em ${showDay(today())} - Página ${p+1} de ${total}`,'','Cliente'.padEnd(62)+'Valor em dívida'.padStart(16)+'   Nova notificação','-'.repeat(WIDE),...lines.slice(p*PER,(p+1)*PER)];
    const s='BT /F1 9 Tf 11 TL 40 555 Td '+body.map(l=>'('+clean(l)+') Tj T*').join(' ')+' ET';
    kids.push(obj.length+1+' 0 R');obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</Font<</F1 3 0 R>>>>/Contents ${obj.length+2} 0 R>>`,`<</Length ${s.length}>>\nstream\n${s}\nendstream`);
  }
  const data='IRDATA['+pack()+']';obj.push(`<</Length ${data.length}>>\nstream\n${data}\nendstream`);
  obj[1]=`<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`;
  let out='%PDF-1.4\n';const off=obj.map((o,i)=>{const at=out.length;out+=`${i+1} 0 obj\n${o}\nendobj\n`;return at});
  const at=out.length;out+=`xref\n0 ${obj.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${obj.length+1}/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`;
  return Uint8Array.from(out,c=>c.charCodeAt(0)&255);
}
