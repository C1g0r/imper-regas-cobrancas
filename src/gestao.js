// Agenda, promessas, níveis de aviso, comparação de mapas e painel.
const sum=a=>a.reduce((s,v)=>s+v,0);
const stillOwes=c=>c.total>0&&!check(c);
const promiseOf=c=>S.notes[key(c)]?.promise;
const broken=c=>{const p=promiseOf(c);return !!(p?.day&&p.day<today()&&stillOwes(c))};
const pending=c=>{const p=promiseOf(c);return !!(p?.day&&p.day>=today()&&stillOwes(c))};
const triedToday=c=>(S.notes[key(c)]?.log||[]).some(l=>dayOf(l)===today());
const inAgenda=c=>stillOwes(c)&&!triedToday(c)&&!pending(c)&&(broken(c)||!wait(c));
const agendaSort=(a,b)=>broken(b)-broken(a)||b.total-a.total||maxLate(b)-maxLate(a);
function promiseTag(c){
  const p=promiseOf(c);if(!p?.day||!stillOwes(c))return '';
  return broken(c)?`<span class="tag bad">Promessa falhada (${showDay(p.day)})</span>`:`<span class="tag ok">Prometeu pagar até ${showDay(p.day)}</span>`;
}
// Nível seguinte: 1 + número de dias diferentes em que já seguiu um aviso escrito.
const autoLevel=c=>Math.min(3,1+new Set((S.notes[key(c)]?.log||[]).filter(l=>['Email enviado com sucesso','Carta enviada'].includes(l.result)).map(dayOf)).size);
const levelOf=c=>S.levels?.[key(c)]||autoLevel(c);
const LEVELS={1:['',''],2:['2.º aviso - ','Voltamos ao seu contacto por continuarem por regularizar os valores já comunicados.'],3:['Aviso final - ','']};
const addDays=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
// Data limite do aviso final: a escolhida (ou 08/01/2027); se já passou, hoje + 8 dias.
const deadline=()=>{const d=S.deadline||'2027-01-08';return d>today()?d:addDays(today(),8)};
const longDay=d=>new Date(d+'T12:00:00').toLocaleDateString('pt-PT',{day:'numeric',month:'long'});
const finalText=()=>['Boa tarde',`Depois de vários contactos e tentativas em que não se conseguiu efetuar a cobrança do saldo pendente, venho informar que se até ao próximo dia ${longDay(deadline())} não se regularizar o saldo pendente a Imper Regas passará a emitir juros à taxa comercial em vigor e recorrerá à via judicial para cobro do respetivo saldo.`,'Envio em anexo o extrato de faturas pendentes','Atentamente,'];
const subjectOf=c=>LEVELS[levelOf(c)][0]+SUBJECT;
const textOf=c=>{if(levelOf(c)===3)return finalText();const extra=LEVELS[levelOf(c)][1];return extra?[extra,...TEXT]:TEXT};
const confirmed=c=>!!S.fichas?.[key(c)]||norm(ficha(c).nome)===norm(c.name);
function extraRows(c){
  if(!stillOwes(c))return '';
  const p=promiseOf(c)||{};
  return `<div class="contact"><strong>Promessa</strong><input type="date" class="pday" value="${esc(p.day||'')}" aria-label="Data prometida para pagamento"><input type="text" class="pval" inputmode="decimal" value="${esc(p.value||'')}" placeholder="Valor prometido (€)" aria-label="Valor prometido"><span class="muted">apague a data para anular</span></div>
  <div class="contact"><strong>Aviso</strong><select class="level" aria-label="Nível do aviso">${[[1,'1.º lembrete'],[2,'2.º aviso'],[3,'Aviso final']].map(([v,t])=>`<option value="${v}" ${v===levelOf(c)?'selected':''}>${t}</option>`).join('')}</select>${levelOf(c)===3?`<label>Regularizar até <input type="date" class="deadline" value="${deadline()}"></label>`:''}<span class="muted">muda o assunto e o texto do email</span></div>`;
}
function bindExtra(d,c,b){
  const n=note(c),day=b.querySelector('.pday'),val=b.querySelector('.pval'),lvl=b.querySelector('.level');
  if(!day)return;
  const set=()=>{n.promise=day.value||val.value?{day:day.value,value:val.value}:null;save()};
  day.onchange=()=>{set();refresh(d,c)};val.oninput=set;
  lvl.onchange=()=>{(S.levels||(S.levels={}))[key(c)]=+lvl.value;save();refresh(d,c)};
  const lim=b.querySelector('.deadline');if(lim)lim.onchange=()=>{S.deadline=lim.value;save();refresh(d,c)};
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
  <p>${debt.length} clientes com dívida · <b>${eur(all)}</b> · agenda de hoje: <b>${debt.filter(inAgenda).length}</b> · promessas falhadas: <b>${debt.filter(broken).length}</b></p>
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
