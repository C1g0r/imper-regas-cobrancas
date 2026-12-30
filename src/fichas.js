const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
function parseClients(lines){
  const out=[];
  for(let l of lines){
    l=l.trim();
    if(!l||/^(IMPERREGAS|IIMM|Lista de Clientes|LLiiss|Nome do Cliente|NNoo|Licenciado|\d\d\.\d\d\.\d{4} )/.test(l))continue;
    const emails=(l.match(/[^\s;\/,<>]+@[^\s;\/,<>]+\.[A-Za-z]{2,}/g)||[]);
    const cut=l.search(/\S+@|(?:\+|00)\d[\d ]{6,}|\b\d[\d ]{5,}\d/);
    const nome=(cut<0?l:l.slice(0,cut)).trim().replace(/[\s\-\/(]+$/,'');
    const nums=(cut<0?'':l.slice(cut).replace(/\S+@\S+/g,' ')).match(/(?:\+|00)\d[\d ]{6,}\d|\b[29]\d{2} ?\d{3} ?\d{3}\b/g)||[];
    const tel=nums.map(n=>n.replace(/ /g,''));
    if(nome)out.push([nome,tel.find(n=>/^(\+351|00351)?2/.test(n))||'',tel.find(n=>!/^(\+351|00351)?2/.test(n))||'',emails.join('; ')]);
  }
  return out;
}
if(typeof module!=='undefined')module.exports={parseClients,norm};
