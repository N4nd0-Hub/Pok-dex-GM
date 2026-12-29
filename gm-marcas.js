/* =========================================================================
   Pokédex GM — Categorias do Move (contato, soco, corte, mordida, som…)
   O seletor é o mesmo da Ficha (scripts/marcas-golpe-v8.js) e a regra é a da
   batalha (arena-rules-v7.js), sempre na versão que estiver no ar.
   window.POKEDEX_MARCAS = {lib()}: categorias escolhidas no Move da biblioteca
   ========================================================================= */
(()=>{
  'use strict';
  const A=()=>window.POKEDEX_GM_API,v=(r,s)=>r?.querySelector(s)?.value||'';
  let lib=[];
  function arruma(raiz){
    const L=[...raiz.querySelectorAll('[data-marcas]:not([data-feito]),[data-selos]:not([data-feito])')];if(!L.length)return;
    if(!window.hhMarcas){L.filter(x=>x.dataset.marcas&&!x.textContent).forEach(x=>x.textContent='Abrindo…');
      window.POKEDEX_LEITOR?.carrega().then(()=>{if(window.hhMarcas)arruma(raiz);else L.forEach(x=>x.closest('.field')?.remove());}).catch(()=>L.forEach(x=>{if(x.dataset.marcas)x.textContent='A Ficha não respondeu. Feche e abra de novo.';}));return;}
    for(const el of L){if(!el.isConnected)continue;el.dataset.feito='1';
      if(el.dataset.selos!=null){try{window.hhMarcas.estilo();el.innerHTML=window.hhMarcas.selos(JSON.parse(el.dataset.selos));}catch(e){}continue;}
      const k=el.dataset.marcas,e=el.closest('.repeat-entry,.modal-body'),id='gm'+k;
      if(k==='lib'){try{lib=JSON.parse(el.dataset.tags||'[]');}catch(x){lib=[];}
        window.hhMarcas.monta(id,el,()=>({name:v(e,'#libMoveName'),category:v(e,'#libMoveCategory'),description:v(e,'#libMoveDescription')}),{tags:lib,muda:t=>{lib=t;}});}
      else{const m=A().app.editor?.model.moves[+k];if(!m)continue;const q=c=>v(e,`[data-subfield="${c}"]`);
        window.hhMarcas.monta(id,el,()=>({name:q('name'),category:q('category'),description:q('text')}),{tags:m.tags||[],muda:t=>{const x=A().app.editor?.model.moves[+k];if(!x)return;x.tags=t;A().editorDirty?.();}});}
      for(const ev of ['input','change'])e.addEventListener(ev,()=>window.hhMarcas.atualiza(id));
    }
  }
  document.addEventListener('DOMContentLoaded',()=>{let q=0;const roda=()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>arruma(document));};new MutationObserver(M=>{if(M.some(m=>m.addedNodes.length))roda();}).observe(document.body,{childList:true,subtree:true});});
  window.POKEDEX_MARCAS={lib:()=>[...lib]};
})();
