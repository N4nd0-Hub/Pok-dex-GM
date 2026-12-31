/* =========================================================================
   Pokédex GM — Gatilhos de forma
   Escolher quando o Pokémon vira a forma (e quando volta) escreve a frase nas
   "Regras da forma". Quem entende a frase é o leitor da Ficha (lerForma), o
   mesmo que a batalha usa; as opções vêm de montador-v8.js (FORMA).
   window.POKEDEX_FORMAS = {bloco, pinta}
   ========================================================================= */
(()=>{
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const A=()=>window.POKEDEX_GM_API,forma=i=>A()?.app?.editor?.forms?.[i],FM=()=>window.hhMontador?.FORMA,SEM=/^(mega|primal|shiny|gigantamax)$/;
  const estados=new Map(),CH=[0,10,20,30,50],LIM=[['','Sem limite'],['1 vez por turno','1 por turno'],['1 vez por batalha','1 por batalha'],['1 vez por entrada','1 por entrada']];
  const est=f=>{let e=estados.get(f.id);if(!e)estados.set(f.id,e={aberto:false,o:{q:FM()?.L[0].v||'',modo:'vira',x:'',ch:0,lim:''},aviso:''});return e;};
  const chip=(k,v,on,t,g)=>`<button type="button" class="mtd-c${on?' on':''}" data-fg="${k}" data-v="${esc(v)}" aria-pressed="${on}">${g?`<i class="gema ${g}"></i>`:''}${esc(t)}</button>`;
  const linha=(n,h)=>`<div class="mtd-l"><b>${n}</b><div>${h}</div></div>`;
  const serve=f=>!!f&&!SEM.test(f.kind||'');
  const bloco=i=>`<section class="ed-bloco"${serve(forma(i))?'':' hidden'}><h3>Quando vira esta forma</h3><div class="lt fgt" data-fg-i="${i}"></div></section>`;
  const previa=e=>FM().frase(e.o)||'Escreva o nome para montar a frase.';
  function mesa(e){
    const F=FM(),o=e.o,q=F.L.find(x=>x.v===o.q)||F.L[0],c=F.CAMPO[q.campo];
    return `<div class="mtd-mesa"><div class="mtd-ss"><label class="mtd-s"><b>Quando</b><select data-fg-s="q">${[...new Set(F.L.map(x=>x.g))].map(g=>`<optgroup label="${esc(g)}">${F.L.filter(x=>x.g===g).map(x=>`<option value="${esc(x.v)}"${x.v===q.v?' selected':''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select></label>${q.enq?'':`<label class="mtd-s"><b>Limite</b><select data-fg-s="lim">${LIM.map(([v,n])=>`<option value="${v}"${v===o.lim?' selected':''}>${n}</option>`).join('')}</select></label>`}</div>
      ${!c?'':c.livre?linha(c.n,`<input class="fgt-x" data-fg-x value="${esc(o.x)}" placeholder="Nome em inglês" aria-label="${c.n} em inglês" maxlength="40" autocomplete="off">`):linha(c.n,c.op.map(p=>chip('x',p.v,String(o.x||c.v)===String(p.v),p.n,q.campo==='tipo'?String(p.v).toLowerCase():'')).join(''))}
      ${q.enq?'':linha('Faz o quê',F.MODO.map(m=>chip('modo',m.v,o.modo===m.v,m.n)).join(''))+linha('Chance',CH.map(n=>chip('ch',n,Number(o.ch)===n,n?n+'%':'Sempre')).join(''))}
      <div class="mtd-p"><p>${esc(previa(e))}</p><button type="button" class="btn btn-primary" data-fg="poe">Adicionar</button></div></div>`;
  }
  function pinta(d,foco){
    const f=forma(+d.dataset.fgI);if(!f)return;
    if(!FM()||!window.hhLeitor?.lerForma){d.innerHTML='<div class="lt-topo"><span class="lt-n">Abrindo os gatilhos…</span></div>';
      window.POKEDEX_LEITOR.carrega().then(()=>{if(!d.isConnected)return;if(FM()&&window.hhLeitor.lerForma)pinta(d);else d.innerHTML='<div class="lt-topo"><span class="lt-n">Atualize a Ficha para usar os gatilhos.</span></div>';}).catch(e=>{d.innerHTML=`<div class="lt-topo"><span class="lt-n">${esc(e.message)}</span><button type="button" class="lt-b" data-fg="de-novo">Tentar de novo</button></div>`;});return;}
    const e=est(f),R=window.hhLeitor.lerForma(f.specialRules),G=R.frases.map((x,j)=>({...x,j})).filter(x=>x.modo&&x.modo!=='fica');
    d.innerHTML=`<div class="lt-topo"><span class="lt-n">${G.length?`${G.length} ${G.length>1?'gatilhos':'gatilho'}`:'Nenhum gatilho. A forma não aparece sozinha na batalha.'}</span><button type="button" class="lt-b" data-fg="abre" aria-expanded="${e.aberto}">${e.aberto?'Fechar':'+ Gatilho'}</button></div>
      ${G.length?`<ul>${G.map(x=>`<li class="lt-f ${x.ok}"><i>${x.ok==='sim'?'✓':'✗'}</i><div><p>${esc(x.txt)}</p>${x.diz.map(t=>`<b>${esc(t)}</b>`).join('')}${x.ok==='sim'?'':'<small>A batalha não entendeu esta frase.</small>'}</div><div class="lt-fim"><button type="button" class="lt-tira" data-fg="tira" data-v="${x.j}" title="Tirar gatilho" aria-label="Tirar gatilho: ${esc(x.txt)}">✕</button></div></li>`).join('')}</ul>
      <div class="fgt-sai">${linha('Ao sair de campo',chip('fica','',!R.fica,'Volta ao normal')+chip('fica','1',R.fica,'Continua nesta forma'))}</div>`:''}
      ${e.aberto?mesa(e):''}<div class="mtd-aviso" role="status">${esc(e.aviso)}</div>`;
    if(foco)d.querySelector(foco)?.focus({preventScroll:true});
  }
  function grava(d,txt){const i=+d.dataset.fgI,f=forma(i);f.specialRules=txt.replace(/[ \t]{2,}/g,' ').replace(/ *\n */g,'\n').trim();const t=document.querySelector(`textarea[data-form-index="${i}"][data-form-field="specialRules"]`);if(t)t.value=f.specialRules;A().editorDirty();window.POKEDEX_GM_EDITOR?.mudou?.();}
  const junta=(s,f)=>{s=String(s||'').trimEnd();return (s?s+(/[.!?]$/.test(s)?' ':'. '):'')+f;};
  document.addEventListener('click',ev=>{
    const b=ev.target.closest?.('.fgt [data-fg]');if(!b)return;ev.preventDefault();const d=b.closest('.fgt'),f=forma(+d.dataset.fgI),k=b.dataset.fg,v=b.dataset.v;if(!f)return;if(k==='de-novo')return pinta(d);
    const e=est(f);e.aviso='';
    if(k==='abre')e.aberto=!e.aberto;
    else if(k==='tira'){const x=window.hhLeitor.lerForma(f.specialRules).frases[+v];let s=String(f.specialRules).replace(x.txt,'');if(!window.hhLeitor.lerForma(s).regras.length)s=s.replace(FM().FICA,'');grava(d,s);}
    else if(k==='fica'){const R=window.hhLeitor.lerForma(f.specialRules);let s=String(f.specialRules||'');for(const x of R.frases)if(x.modo==='fica')s=s.replace(x.txt,'');grava(d,v?junta(s,FM().FICA):s);}
    else if(k==='poe'){const t=FM().frase(e.o);if(!t){pinta(d,'[data-fg-x]');return;}const s=junta(f.specialRules,t);if(String(f.specialRules||'').includes(t))e.aviso='Esse gatilho já está na forma.';else if(s.length>900)e.aviso='As regras passariam de 900 letras, e a batalha só lê as primeiras 900.';else{grava(d,s);e.aberto=false;e.aviso='✓ Gatilho adicionado.';}}
    else e.o[k]=k==='ch'?Number(v):v;
    pinta(d,`[data-fg="${k}"]${v!=null&&k!=='tira'?`[data-v="${CSS.escape(v)}"]`:''}`);if(k==='abre'&&e.aberto)d.querySelector('.mtd-mesa')?.scrollIntoView({block:'nearest',behavior:'smooth'});
  });
  document.addEventListener('change',ev=>{const t=ev.target;if(t.dataset?.fgS){const d=t.closest('.fgt'),e=est(forma(+d.dataset.fgI));e.o[t.dataset.fgS]=t.value;if(t.dataset.fgS==='q')e.o.x='';e.aviso='';pinta(d,`[data-fg-s="${t.dataset.fgS}"]`);}
    if(t.dataset?.formField==='kind'){const d=document.querySelector(`.fgt[data-fg-i="${t.dataset.formIndex}"]`);if(d)d.closest('section').hidden=SEM.test(t.value);}});
  let espera=0;
  document.addEventListener('input',ev=>{const t=ev.target;if(t.dataset?.fgX!=null){const d=t.closest('.fgt'),e=est(forma(+d.dataset.fgI));e.o.x=t.value;d.querySelector('.mtd-p p').textContent=previa(e);return;}
    if(t.dataset?.formField==='specialRules'){const d=document.querySelector(`.fgt[data-fg-i="${t.dataset.formIndex}"]`);clearTimeout(espera);espera=setTimeout(()=>d?.isConnected&&pinta(d),260);}});
  document.addEventListener('DOMContentLoaded',()=>{const m=document.getElementById('modal');if(!m)return;let q=0;new MutationObserver(()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>m.querySelectorAll('.fgt:empty').forEach(d=>pinta(d)));}).observe(m,{childList:true,subtree:true});});
  window.POKEDEX_FORMAS={bloco,pinta};
})();
