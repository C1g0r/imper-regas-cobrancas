// Agenda, níveis de aviso, comparação de mapas e painel.
const sum=a=>a.reduce((s,v)=>s+v,0);
const stillOwes=c=>c.total>0&&!legal(c);
const triedToday=c=>(S.notes[key(c)]?.log||[]).some(l=>dayOf(l)===today());
const inAgenda=c=>stillOwes(c)&&!triedToday(c)&&!wait(c);
const agendaSort=(a,b)=>b.total-a.total||maxLate(b)-maxLate(a);
// Nível seguinte: 1 + número de dias diferentes em que já seguiu um aviso escrito.
const autoLevel=c=>{const n=S.notes[key(c)]||{};return Math.min(3,1+new Set((n.log||[]).filter(l=>['Email enviado com sucesso','Carta enviada'].includes(l.result)&&!(n.reset&&dayOf(l)<=n.reset)).map(dayOf)).size)};
// Quem devia no mapa anterior e no mais recente já não deve volta ao 1.º lembrete.
function resetLevels(tab){
  const T=orderedTabs(),i=T.indexOf(tab);
  if(i!==T.length-1)return;
  const ref=[...T.slice(0,i)].reverse().find(x=>x.report.date!==tab.report.date);
  if(!ref)return;
  const owes=c=>c.total>0||check(c),day=tab.report.date.split('.').reverse().join('-');
  const still=new Set(tab.report.clients.filter(owes).flatMap(c=>[key(c),norm(c.name)]));
  ref.report.clients.filter(c=>owes(c)&&!still.has(key(c))&&!still.has(norm(c.name))).forEach(c=>{
    const k=key(c);if(S.notes[k])S.notes[k].reset=day;if(S.levels)delete S.levels[k];
  });
}
const levelOf=c=>S.levels?.[key(c)]||autoLevel(c);
const LEVELS={1:['',''],2:['2.º aviso - ','Voltamos ao seu contacto por continuarem por regularizar os valores já comunicados.'],3:['Aviso final - ','']};
const addDays=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
// Data limite do aviso final: hoje + 8 dias. Uma data escolhida à mão vale nesse dia e enquanto der pelo menos 8 dias.
const deadline=()=>{const d=S.deadline,min=addDays(today(),8);return d&&d>today()&&(S.deadlineDay===today()||d>=min)?d:min};
const longDay=d=>new Date(d+'T12:00:00').toLocaleDateString('pt-PT',{day:'numeric',month:'long'});
const finalText=()=>['Boa tarde',`Depois de vários contactos e tentativas em que não se conseguiu efetuar a cobrança do saldo pendente, venho informar que se até ao próximo dia ${longDay(deadline())} não se regularizar o saldo pendente a Imper Regas passará a emitir juros à taxa comercial em vigor e recorrerá à via judicial para cobro do respetivo saldo.`,'Envio em anexo o extrato de faturas pendentes','Atentamente,'];
const subjectOf=c=>LEVELS[levelOf(c)][0]+SUBJECT;
const textOf=c=>{if(levelOf(c)===3)return finalText();const extra=LEVELS[levelOf(c)][1];return extra?[extra,...TEXT]:TEXT};
const confirmed=c=>!!S.fichas?.[key(c)]||norm(ficha(c).nome)===norm(c.name);
// WhatsApp segue o mesmo nível de aviso do email.
function waText(c){
  const n=levelOf(c),v=eur(c.total);
  if(n===3){const [ola,aviso]=finalText();return `${ola}\n\n${aviso}\n\nSaldo pendente: ${v}. Imper Regas`}
  return n===2?`Bom dia, ${LEVELS[2][1].charAt(0).toLowerCase()+LEVELS[2][1].slice(1)} (${v}). Imper Regas`
    :`Bom dia, contactamos da Imper Regas sobre a regularização de valores em dívida (${v}).`;
}
// Janela do aviso: aparece ao escolher WhatsApp ou email (a carta não precisa).
const ANEXOS={}; // documentos extra do email, só até o email ser preparado
const RASCUNHOS={}; // texto do email alterado à mão, por cliente e nível de aviso
const draftKey=c=>[key(c),levelOf(c),levelOf(c)===3?deadline():''].join('|');
const bodyOf=c=>{const t=RASCUNHOS[draftKey(c)];return t&&t.trim()?t:textOf(c).join('\n\n')};
const ccOf=c=>{const n=S.notes[key(c)]||{},pre=(n.ccpre||[]).filter(e=>ccList().includes(e));return [...new Set([...pre,...emails(n.cc)].map(e=>e.toLowerCase()))]};
let reabrirAviso=null;
const ccList=()=>[...new Set([...CCPRE,...(S.ccList||[])].map(e=>e.toLowerCase()))];
function avisoPop(c,how){
  reabrirAviso=()=>avisoPop(c,how);
  const d=$('#dlg'),n=levelOf(c),wa=how==='wa';
  d.innerHTML=`<h3>Aviso · ${wa?'WhatsApp':'Email'}</h3><p class="muted">${esc(c.name)} · ${eur(c.total)}</p>
  <div class="contact"><strong>Aviso</strong><select class="level" aria-label="Nível do aviso">${[[1,'1.º lembrete'],[2,'2.º aviso'],[3,'Aviso final']].map(([v,t])=>`<option value="${v}" ${v===n?'selected':''}>${t}</option>`).join('')}</select>${n===3?`<label>Regularizar até <input type="date" class="deadline" min="${addDays(today(),1)}" value="${deadline()}"></label>`:''}</div>
  ${wa?'':`<p><b>Assunto:</b> ${esc(subjectOf(c))}</p>`}${wa?'':`<div class="aba"><div class="aba-t">Adicionar destinatário em Cc (opcional) <span class="n-cc"></span></div><div><div class="emails">${ccList().map(e=>`<div class="linha-cc"><label><input type="checkbox" class="ccpre" value="${esc(e)}" ${((S.notes[key(c)]||{}).ccpre||[]).includes(e)?'checked':''}> ${esc(e)}</label>${CCPRE.includes(e)?'':`<button type="button" data-tirar="${esc(e)}" aria-label="Retirar da lista">×</button>`}</div>`).join('')||'<p class="muted">A lista está vazia. Escreva ou cole os emails em baixo (separados por ;) e carregue em "Adicionar à lista".</p>'}</div><div class="novo-cc"><input type="text" class="cc" inputmode="email" autocomplete="off" placeholder="Outro email (separar por ;)" aria-label="Outro destinatário em Cc" value="${esc((S.notes[key(c)]||{}).cc||'')}"><button type="button" data-juntar>Adicionar à lista</button></div></div></div>`}${wa?'':`<div style="margin:0 0 8px"><label style="display:block">Anexar documentos (opcional)<input type="file" class="docs" multiple style="display:block;margin-top:4px;max-width:100%"></label><div class="lista-docs"></div><p class="muted" style="margin:4px 0">O extrato em PDF já segue sempre em anexo.</p></div>`}${wa?`<div class="preview">${esc(waText(c))}</div>`:`<label style="display:block;margin:10px 0 0">Texto do email (pode alterar)<textarea class="corpo" rows="12" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;font:inherit;resize:vertical">${esc(bodyOf(c))}</textarea></label><button type="button" data-repor>Repor texto original</button>${SIGN.length>100?'<p class="muted" style="margin:4px 0">A assinatura é acrescentada no fim.</p>':''}`}
  <div class="row"><button data-cancel>Cancelar</button><button class="primary" data-next>${wa?'Abrir WhatsApp':'Preparar email'}</button></div>`;
  d.querySelector('.level').onchange=e=>{(S.levels||(S.levels={}))[key(c)]=+e.target.value;save();avisoPop(c,how)};
  const lim=d.querySelector('.deadline');if(lim)lim.onchange=()=>{S.deadline=lim.value;S.deadlineDay=today();save();avisoPop(c,how)};
  d.querySelector('[data-cancel]').onclick=()=>d.close();
  const cc=d.querySelector('.cc');
  if(cc)cc.oninput=()=>{const k=key(c);(S.notes[k]||(S.notes[k]={phone:'',email:'',obs:'',log:[]})).cc=cc.value.trim();save()};
  const corpo=d.querySelector('.corpo');
  if(corpo){
    corpo.oninput=()=>{RASCUNHOS[draftKey(c)]=corpo.value};
    d.querySelector('[data-repor]').onclick=()=>{delete RASCUNHOS[draftKey(c)];corpo.value=bodyOf(c)};
  }
  const boxes=[...d.querySelectorAll('.ccpre')];
  boxes.forEach(x=>x.onchange=()=>{const k=key(c);(S.notes[k]||(S.notes[k]={phone:'',email:'',obs:'',log:[]})).ccpre=boxes.filter(b=>b.checked).map(b=>b.value);save()});
  const aba=d.querySelector('.aba');
  if(aba){
    const nota=()=>{const k=key(c);return S.notes[k]||(S.notes[k]={phone:'',email:'',obs:'',log:[]})};
    const conta=()=>{const q=ccOf(c).length;d.querySelector('.n-cc').textContent=q?`· ${q} selecionado${q>1?'s':''}`:''};
    aba.addEventListener('input',conta);aba.addEventListener('change',conta);conta();
    d.querySelector('[data-juntar]').onclick=()=>{
      const campo=d.querySelector('.cc'),partes=campo.value.split(/[;,\s]+/).filter(Boolean),bad=partes.filter(e=>!EMAIL.test(e));
      if(!partes.length)return campo.focus();
      if(bad.length){alert('Endereço inválido: '+bad.join(', '));return campo.focus()}
      const novos=partes.map(e=>e.toLowerCase()),n=nota();
      S.ccList=[...new Set([...(S.ccList||[]),...novos.filter(e=>!CCPRE.includes(e))])];
      n.ccpre=[...new Set([...(n.ccpre||[]),...novos])];n.cc='';save();avisoPop(c,how);
    };
    d.querySelectorAll('[data-tirar]').forEach(x=>x.onclick=()=>{S.ccList=(S.ccList||[]).filter(e=>e.toLowerCase()!==x.dataset.tirar);save();avisoPop(c,how)});
  }
  const docs=d.querySelector('.docs');
  if(docs){
    const k=key(c),box=d.querySelector('.lista-docs');
    const show=()=>{
      box.innerHTML=(ANEXOS[k]||[]).map((f,i)=>`<div>📎 ${esc(f.name)} <span class="muted">(${Math.max(1,Math.round(f.bytes.length/1024))} KB)</span> <button type="button" data-rm="${i}" aria-label="Remover anexo">×</button></div>`).join('');
      box.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{ANEXOS[k].splice(+x.dataset.rm,1);show()});
    };
    docs.onchange=async()=>{
      const go=d.querySelector('[data-next]');go.disabled=true;
      try{for(const f of [...docs.files])(ANEXOS[k]||(ANEXOS[k]=[])).push({name:f.name,type:f.type,bytes:new Uint8Array(await f.arrayBuffer())})}
      catch(e){alert('Não foi possível ler um dos documentos.')}
      docs.value='';go.disabled=false;show();
    };
    show();
  }
  d.querySelector('[data-cancel]').addEventListener('click',()=>{delete ANEXOS[key(c)];delete RASCUNHOS[draftKey(c)]});
  d.querySelector('[data-next]').onclick=()=>{
    const bad=cc?cc.value.split(/[;,\s]+/).filter(e=>e&&!EMAIL.test(e)):[];
    if(bad.length){alert('Endereço em Cc inválido: '+bad.join(', '));return cc.focus()}
    const mb=(ANEXOS[key(c)]||[]).reduce((s,f)=>s+f.bytes.length,0)/1048576;
    if(!wa&&mb>15&&!confirm(`Os anexos somam ${Math.round(mb)} MB e o email pode ser recusado. Continuar?`))return;
    d.close();notify(c,how)};
  d.classList.toggle('largo',!wa);
  if(!d.open)d.showModal();
}
const orderedTabs=()=>{const iso=t=>t.report.date.split('.').reverse().join('');return [...S.tabs].sort((a,b)=>iso(a).localeCompare(iso(b))||a.id.localeCompare(b.id))};
function compare(){
  const T=orderedTabs(),i=T.findIndex(t=>t.id===cur().id);
  if(i<1)return null;
  const byName=r=>new Map(r.clients.map(c=>[norm(c.name),c])),a=byName(T[i-1].report),b=byName(cur().report);
  const id=d=>d.desc+'|'+d.em,res={from:T[i-1].report.date,to:cur().report.date,gone:[],part:[],fresh:[]};
  for(const k of new Set([...a.keys(),...b.keys()])){
    const o=a.get(k),n=b.get(k),name=(n||o).name,now=new Set((n?.docs||[]).map(id)),before=new Set((o?.docs||[]).map(id));
    const out=sum((o?.docs||[]).filter(d=>!now.has(id(d))).map(d=>d.val)),add=sum((n?.docs||[]).filter(d=>!before.has(id(d))).map(d=>d.val));
    if(o&&o.total>0&&(!n||n.total<=0))res.gone.push([name,o.total]);
    else if(out>.005)res.part.push([name,out]);
    if(add>.005)res.fresh.push([name,add]);
  }
  return res;
}
// Incumprimento novo: documentos vencidos que no mapa anterior (de outra data) ainda não estavam vencidos.
// Conta também quem já devia e passa a ter mais uma fatura vencida.
const dueDocs=c=>c.docs.filter(d=>d.late>0);
const docId=d=>d.desc+'|'+d.em;
const defaulting=c=>stillOwes(c)&&dueDocs(c).length>0;
function markNew(tab){
  const T=orderedTabs(),i=T.indexOf(tab);
  if(i!==T.length-1)return [];
  const earlier=T.slice(0,i),ref=[...earlier].reverse().find(t=>t.report.date!==tab.report.date);
  if(!ref)return [];
  const before=new Map(ref.report.clients.map(c=>[norm(c.name),new Set(c.total>0?dueDocs(c).map(docId):[])]));
  const old=new Map(earlier.flatMap(t=>(t.novos||[]).map(x=>[x.k,x])));
  const same=new Map(earlier.filter(t=>t.report.date===tab.report.date).flatMap(t=>(t.novos||[]).filter(x=>!x.old).map(x=>[x.k,x])));
  tab.novos=tab.report.clients.filter(defaulting).flatMap(c=>{
    const had=before.get(norm(c.name))||new Set(),docs=dueDocs(c).filter(d=>!had.has(docId(d))),k=key(c);
    if(docs.length){
      // Importar outra vez o mapa do mesmo dia não volta a avisar o que já foi aberto.
      return [{k,name:c.name,first:!had.size,val:sum(docs.map(d=>d.val)),days:Math.max(...docs.map(d=>d.late)),at:same.get(k)?.at||+tab.id.slice(1),ok:!!same.get(k)?.ok}];
    }
    const x=old.get(k);return x&&isOpen(x,tab)?[{...x,old:true}]:[];
  });
  earlier.forEach(t=>(t.novos||[]).forEach(x=>x.ok=true));
  return tab.novos.filter(x=>!x.old&&isOpen(x,tab));
}
// O aviso só sai com um contacto válido registado depois de ele aparecer, ou com a validação manual.
const contactedSince=x=>(S.notes[x.k]?.log||[]).some(l=>OK.includes(l.result)&&l.at>x.at);
const isOpen=(x,tab)=>!x.ok&&!contactedSince({...x,at:x.at||+tab.id.slice(1)});
const newOf=c=>cur().novos?.find(x=>x.k===key(c)&&isOpen(x,cur()));
const newState=x=>x.ok?'Validado':isOpen(x,cur())?'Por notificar':'Notificado';
const newLabel=x=>x.first?'Entrou em incumprimento':'Nova fatura vencida';
function validateNew(k){
  S.tabs.forEach(t=>(t.novos||[]).forEach(x=>{if(x.k===k)x.ok=true}));
  save();
}
const newRows=list=>`<div class="scroll"><table><tr><th>Cliente</th><th>Situação</th><th>Estado</th><th class="r">Vencido agora</th><th class="r">Atraso (dias)</th><th></th></tr>${list.map(x=>`<tr><td>${esc(x.name)}</td><td>${newLabel(x)}</td><td>${newState(x)}</td><td class="r">${eur(x.val)}</td><td class="r">${x.days}</td><td><button data-open="${esc(x.k)}">Abrir</button></td></tr>`).join('')}</table></div>`;
function bindOpen(d){
  d.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const c=cur().report.clients.find(x=>key(x)===b.dataset.open);if(c){d.close();openClient(c)}});
}
function newAlert(fresh){
  if(!fresh.length)return;
  const d=$('#dlg');
  d.innerHTML=`<h3>⚠️ ${fresh.length===1?'1 cliente':fresh.length+' clientes'} com novo incumprimento</h3><p class="muted">Têm faturas que venceram desde o mapa anterior. Ficam a vermelho na lista até registar um contacto válido ou os validar.</p>${newRows(fresh)}<div class="row"><button data-close>Fechar</button></div>`;
  d.querySelector('[data-close]').onclick=()=>d.close();bindOpen(d);
  if(!d.open)d.showModal();
}
function panel(){
  if(!cur()){$('#msg').textContent='Importe primeiro um mapa de dívidas.';return}
  const debt=cur().report.clients.filter(stillOwes),all=sum(debt.map(c=>c.total));
  const bands=[['Até 60 dias',-1e9,60],['61 a 180 dias',60,180],['181 dias a 2 anos',180,730],['Mais de 2 anos',730,1e9]].map(([t,lo,hi])=>[t,sum(debt.flatMap(c=>c.docs).filter(d=>d.late>lo&&d.late<=hi).map(d=>d.val))]);
  const max=Math.max(1,...bands.map(x=>x[1]));
  const table=rows=>rows.length?`<div class="scroll"><table>${rows.sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<tr><td>${esc(n)}</td><td class="r">${eur(v)}</td></tr>`).join('')}</table></div>`:'<p class="muted">Nenhum.</p>';
  const cmp=compare();
  $('#dlg').innerHTML=`<h3>Painel · mapa de ${esc(cur().report.date)}</h3>
  <p>${debt.length} clientes com dívida · <b>${eur(all)}</b> · agenda de hoje: <b>${debt.filter(inAgenda).length}</b></p>
  ${(L=>L.length?`<h4>Em contencioso (${L.length}) · ${eur(sum(L.map(owed)))}</h4>${table(L.map(c=>[c.name,owed(c)]))}`:'')(cur().report.clients.filter(legal))}
  <h4>Novo incumprimento neste mapa</h4>${cmp?((cur().novos||[]).some(x=>!x.old)?newRows(cur().novos.filter(x=>!x.old)):'<p class="muted">Nenhum cliente novo.</p>'):'<p class="muted">É preciso um mapa anterior para saber o que venceu entretanto.</p>'}
  <h4>Dívida por atraso</h4>${bands.map(([t,v])=>`<div class="band"><span>${t}</span><i style="width:${Math.max(0,v)/max*45}%"></i><b>${eur(v)}</b></div>`).join('')}
  <h4>10 maiores devedores</h4>${table(debt.map(c=>[c.name,c.total]).sort((a,b)=>b[1]-a[1]).slice(0,10))}
  <h4>Comparação com o mapa anterior</h4>${cmp?`<p class="muted">De ${esc(cmp.from)} para ${esc(cmp.to)}. "Saiu do mapa" costuma ser pagamento, mas confirme no PHC.</p>
  <p><b>Saíram do mapa: ${cmp.gone.length} (${eur(sum(cmp.gone.map(x=>x[1])))})</b></p>${table(cmp.gone)}
  <p><b>Saíram alguns documentos: ${cmp.part.length} (${eur(sum(cmp.part.map(x=>x[1])))})</b></p>${table(cmp.part)}
  <p><b>Documentos novos: ${cmp.fresh.length} (${eur(sum(cmp.fresh.map(x=>x[1])))})</b></p>${table(cmp.fresh)}`:'<p class="muted">Importe um segundo mapa para ver o que mudou.</p>'}
  <div class="row"><button data-close>Fechar</button></div>`;
  $('#dlg').querySelector('[data-close]').onclick=()=>$('#dlg').close();
  bindOpen($('#dlg'));
  if(!$('#dlg').open)$('#dlg').showModal();
}
function backupWarning(){
  const used=Object.values(S.notes).some(n=>n.log?.length),old=!S.backup||Date.parse(today())-Date.parse(S.backup)>7*864e5;
  return used&&old?'<p class="tag warn">Não faz uma cópia de segurança há mais de 7 dias: Exportar → Cópia completa.</p>':'';
}
