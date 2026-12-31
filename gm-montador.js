/* =========================================================================
   Pokédex GM — Montador de mecânicas
   Clicar nas peças (resiste a tipo, carga, proteção, gatilho…) escreve o texto
   da Ability ou do move. O catálogo vem da Ficha (montador-v8.js), na mesma
   versão do leitor: cada frase é uma que a batalha executa.
   window.POKEDEX_MONTADOR = {abre, disponivel}
   ========================================================================= */
(()=>{
  'use strict';
  const L=()=>window.POKEDEX_LEITOR,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CH=[0,10,20,30,50],semAc=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const chip=(k,v,on,txt,gema)=>`<button type="button" class="mtd-c${on?' on':''}" data-mt="${k}" data-v="${esc(v)}" aria-pressed="${on}">${gema?`<i class="gema ${gema}"></i>`:''}${esc(txt)}</button>`;
  const linha=(n,h)=>`<div class="mtd-l"><b>${n}</b><div>${h}</div></div>`;
  const um=(o,v)=>`<option value="${esc(o.v)}"${o.v===v?' selected':''}>${esc(o.n)}</option>`;
  const opcoes=(op,v)=>op[0]?.g?[...new Set(op.map(o=>o.g))].map(g=>`<optgroup label="${esc(g)}">${op.filter(o=>o.g===g).map(o=>um(o,v)).join('')}</optgroup>`).join(''):op.map(o=>um(o,v)).join('');
  const sel=(k,n,op,v)=>`<label class="mtd-s"><b>${n}</b><select data-mt-s="${k}">${opcoes(op,v)}</select></label>`;
  function campo(M,k,c,v){
    const C=M.CAMPOS[c],tp=/^tipo/.test(c);
    return linha(C.n,C.op.map(o=>chip('campo:'+k,o.v,C.varios?v.includes(o.v):String(v)===String(o.v),o.n,tp?String(o.v).toLowerCase():'')).join(''));
  }
  /* as peças que servem para o que está sendo escrito */
  function grupos(t){const M=window.hhMontador,{tipo,d}=L().dados(t),st=/^status$/i.test(d.category||'');return {tipo,G:M.GRUPOS[tipo].map(g=>({...g,L:g.L.filter(e=>tipo!=='golpe'||!e.so||e.so===(st?'status':'dano'))})).filter(g=>g.L.length)};}
  const chave=t=>{const {tipo,d}=L().dados(t);return tipo+(tipo==='golpe'?/^status$/i.test(d.category||''):'');};
  function achada(G,s){const [a,i]=String(s.id||'').split('|');return G.find(g=>g.n===a)?.L.find(e=>e.n===i);}
  function frase(tipo,e,s){const M=window.hhMontador;return M.texto(tipo,e,s.v,{q:s.o.q,se:s.o.se,ch:M.aceitaChance(e)?Number(s.o.ch)||0:0,lim:s.o.lim});}
  function mesa(M,tipo,e,s){
    let h=`<div class="mtd-t">${esc(e.n)}</div>`+Object.entries(e.p).map(([k,c])=>campo(M,k,c,s.v[k])).join('');
    if(e.ef){
      if(tipo==='ability'){const q=M.QUANDO.find(x=>x.v===s.o.q),z=M.SE.find(x=>x.v===s.o.se);
        h+=`<div class="mtd-ss">${sel('q','Quando',M.QUANDO,s.o.q)}${sel('se','Só se',M.SE,s.o.se)}${sel('lim','Limite',M.LIM,s.o.lim)}</div>`+(q?.tipo?campo(M,'qtipo','tipo',s.v.qtipo):'')+(z?.clima?campo(M,'qclima','clima',s.v.qclima):'');}
      else{const S=M.SEG.filter(x=>!(x.ko&&e.alvo)),z=S.find(x=>x.v===s.o.se);h+=`<div class="mtd-ss">${sel('se','Só se',S,s.o.se)}</div>`+(z?.clima?campo(M,'qclima','clima',s.v.qclima):'')+(z?.status?campo(M,'qstatus','status',s.v.qstatus):'');}
      if(M.aceitaChance(e))h+=linha('Chance',CH.map(x=>chip('ch',x,Number(s.o.ch||0)===x,x?x+'%':'Sempre')).join(''));
    }
    return h+`<div class="mtd-p"><p>${esc(frase(tipo,e,s))}</p><button type="button" class="btn btn-primary" data-mt="poe">Pôr no texto</button></div>`;
  }
  function pinta(t,foco){
    const M=window.hhMontador,x=t._mt,s=x._s,{tipo,G}=grupos(t);if(s.tipo!==tipo){s.tipo=tipo;s.aba=G[0].n;s.id='';s.busca='';s.aviso='';}s.chave=chave(t);
    if(!G.some(g=>g.n===s.aba))s.aba=G[0].n;
    const q=semAc(s.busca.trim()),mostra=q?G.map(g=>({...g,L:g.L.filter(e=>semAc(g.n+' '+e.n).includes(q))})).filter(g=>g.L.length):G.filter(g=>g.n===s.aba),e=achada(G,s);
    const y=x.querySelector('.mtd-pecas')?.scrollTop||0;
    x.innerHTML=`<div class="mtd-topo"><input type="search" placeholder="Buscar mecânica" aria-label="Buscar mecânica" value="${esc(s.busca)}"><button type="button" class="lt-b" data-mt="fecha">Fechar</button></div>
      ${q?'':`<div class="mtd-abas" role="tablist">${G.map(g=>`<button type="button" role="tab" data-mt="aba" data-v="${esc(g.n)}" aria-selected="${g.n===s.aba}">${esc(g.n)}</button>`).join('')}</div>`}
      <div class="mtd-pecas">${mostra.map(g=>`${q?`<b>${esc(g.n)}</b>`:''}${g.L.map(p=>`<button type="button" class="mtd-x${s.id===g.n+'|'+p.n?' on':''}" data-mt="peca" data-v="${esc(g.n+'|'+p.n)}">${esc(p.n)}${Object.keys(p.p).length||p.ef?'<i>…</i>':''}</button>`).join('')}`).join('')||'<p>Nada com esse nome.</p>'}</div>
      ${e?`<div class="mtd-mesa">${mesa(M,tipo,e,s)}</div>`:''}<div class="mtd-aviso" role="status">${esc(s.aviso||'')}</div>`;
    x.querySelector('.mtd-pecas').scrollTop=y;
    if(foco){const f=[...x.querySelectorAll('[data-mt],[data-mt-s],input')].find(foco);f?.focus({preventScroll:true});}
  }
  function poe(t,f){
    const s=t.value.trimEnd(),x=t._mt._s;
    if(s.includes(f)){x.aviso='Essa frase já está no texto.';return;}
    if((s+' '+f).length>900){x.aviso='O texto passaria de 900 letras, e a batalha só lê as primeiras 900.';return;}
    t.value=(s?s+(/[.!?]$/.test(s)?' ':'. '):'')+f;t.dispatchEvent(new Event('input',{bubbles:true}));L().pinta(t);x.aviso='✓ '+f;
  }
  function abre(t){
    if(t._mt?.isConnected){t._mt.remove();t._mt=null;return;}
    if(!window.hhMontador)return;
    const x=document.createElement('div');x.className='mtd';x._t=t;x._s={aba:'',busca:'',id:'',v:{},o:{},tipo:''};t._mt=x;(t._lt||t).before(x);pinta(t);x.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('.mtd [data-mt]');if(!b)return;ev.preventDefault();const x=b.closest('.mtd'),t=x._t,s=x._s,M=window.hhMontador,k=b.dataset.mt,v=b.dataset.v,mesmo=e=>e.dataset.mt===k&&e.dataset.v===v;
    if(k==='fecha'){abre(t);t.focus();return;}
    const {tipo,G}=grupos(t);s.aviso='';
    if(k==='aba'){s.aba=v;s.id='';}
    else if(k==='peca'){s.id=v;const e=achada(G,s);s.v={...M.inicial(e),qtipo:'Fire',qclima:'Sol forte',qstatus:'Burn'};s.o=e.ef?{q:tipo==='ability'?M.QUANDO[0].v:'',se:'',ch:0,lim:''}:{};
      if(!e.ef&&!Object.keys(e.p).length){s.id='';poe(t,frase(tipo,e,s));}}
    else if(k==='ch')s.o.ch=Number(v);
    else if(k.startsWith('campo:')){const c=k.slice(6),e=achada(G,s),C=M.CAMPOS[e.p[c]||c.slice(1)],o=C.op.find(o=>String(o.v)===v).v;
      if(C.varios){const l=s.v[c].includes(o)?s.v[c].filter(q=>q!==o):[...s.v[c],o];if(l.length)s.v[c]=C.op.map(q=>q.v).filter(q=>l.includes(q));}else s.v[c]=o;}
    else if(k==='poe')poe(t,frase(tipo,achada(G,s),s));
    pinta(t,mesmo);if(k==='peca'&&s.id)x.querySelector('.mtd-mesa')?.scrollIntoView({block:'nearest',behavior:'smooth'});
  });
  document.addEventListener('change',ev=>{const e=ev.target,x=e.closest?.('.mtd');if(!x)return;ev.stopPropagation();if(e.dataset.mtS){x._s.o[e.dataset.mtS]=e.value;x._s.aviso='';pinta(x._t,f=>f.dataset.mtS===e.dataset.mtS);}},true);
  document.addEventListener('input',ev=>{const e=ev.target,x=e.closest?.('.mtd');if(!x)return;ev.stopPropagation();if(e.type==='search'){x._s.busca=e.value;const p=e.selectionStart;pinta(x._t,f=>f.type==='search');const n=x.querySelector('input');try{n.setSelectionRange(p,p);}catch(_){}}},true);
  /* mudou a categoria do move: as peças mudam junto */
  document.addEventListener('change',()=>document.querySelectorAll('.mtd').forEach(x=>{if(x._t?.isConnected&&x._s.chave!==chave(x._t))pinta(x._t);}));
  window.POKEDEX_MONTADOR={abre,get disponivel(){return !!window.hhMontador;}};
})();
