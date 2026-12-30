/* =========================================================================
   Pokédex GM — aba Moves do editor
   Barra fixa no topo (criar, biblioteca, organizar, buscar) e a lista
   compacta: cada golpe é uma linha que abre, arrasta e troca de lugar.
   window.POKEDEX_GM_MOVES = {tab, row, setup, atualiza, ordena, nivel}
   ========================================================================= */
((root)=>{
  'use strict';
  const NOVO=t=>({name:'',type:t||'Normal',category:'Physical',power:40,accuracy:90,accuracyCanonical:100,learn:'',text:''});
  const CAT={Physical:'Físico',Special:'Especial',Status:'Status'};
  /* "Lv. 16 / TM" é nível 16; "TM16" não é nível; inicial e evolução vêm antes de tudo */
  function nivel(learn){
    const s=String(learn||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    const m=/(?:\blv|\blvl|\blevel|\bnivel|\bnv)\.?\s*(\d+)/.exec(s)||/^(\d+)\b/.exec(s);
    if(m)return Number(m[1]);return /\binicial\b|\bevolu/.test(s)?0:Infinity;
  }
  const nome=m=>String(m.name||'').toLowerCase();
  const ORDENS={
    nivel:['Nível',(a,b)=>{const x=nivel(a.learn),y=nivel(b.learn);return x===y?(x===Infinity?String(a.learn||'\uffff').localeCompare(String(b.learn||'\uffff')):0):x-y;}],
    nome:['Nome',(a,b)=>(nome(a)||'\uffff').localeCompare(nome(b)||'\uffff')],
    tipo:['Tipo',(a,b)=>String(a.type).localeCompare(String(b.type))||(Number(b.power)||0)-(Number(a.power)||0)],
    categoria:['Categoria',(a,b)=>Object.keys(CAT).indexOf(a.category)-Object.keys(CAT).indexOf(b.category)||(Number(b.power)||0)-(Number(a.power)||0)],
    power:['Power',(a,b)=>(Number(b.power)||0)-(Number(a.power)||0)]};
  const ordena=(L,k)=>[...L].sort(ORDENS[k][1]);
  const muda=(L,de,para)=>{const R=[...L],[x]=R.splice(de,1);R.splice(Math.max(0,Math.min(R.length,para)),0,x);return R;};
  const api={nivel,ordena,muda,ORDENS};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}

  let A=null,campos=null,busca='',volta=null,dono=null;const abertos=new WeakSet();
  const $=s=>document.querySelector('#editorBody '+s),moves=()=>A.app.editor.model.moves,esc=s=>A.esc(s);
  const serve=m=>{const q=busca.trim().toLowerCase();return !q||[m.name,m.type,m.category,CAT[m.category],m.learn,m.text].some(x=>String(x||'').toLowerCase().includes(q));};
  /* desfazer só vale enquanto nada novo entrou na lista */
  const podeVoltar=()=>volta&&moves().every(m=>volta.L.includes(m));
  const info=m=>`${CAT[m.category]||m.category||''}${m.category==='Status'?'':` · ${Number(m.power)||0}`}${m.learn?` · ${m.learn}`:''}`;
  function row(m,i){
    const ab=abertos.has(m),n=moves().length,b=(k,t,l,off='')=>`<button type="button" class="mv-b${k==='tira'?' tira':''}" data-mv="${k}" title="${l}" aria-label="${l}: ${esc(m.name||'Move sem nome')}" ${off}>${t}</button>`;
    return `<div class="repeat-entry mv-item${ab?' aberto':''}" data-mv-i="${i}" ${serve(m)||ab?'':'hidden'}><div class="mv-linha">
      <button type="button" class="mv-alca" data-mv-alca ${busca?'disabled':''} title="Arraste para mudar de lugar" aria-label="Arrastar ${esc(m.name||'Move sem nome')}"><i></i></button>
      <input type="number" class="mv-pos" data-mv-pos min="1" max="${n}" value="${i+1}" title="Posição na lista" aria-label="Posição de ${esc(m.name||'Move sem nome')}">
      <button type="button" class="mv-nome" data-mv="abre" aria-expanded="${ab}"><i class="gema ${esc(String(m.type||'normal').toLowerCase())}" title="${esc(m.type||'')}"></i><span><b class="${m.name?'':'vazio'}">${esc(m.name||'Move sem nome')}</b><small>${esc(info(m))}</small></span><i class="mv-seta" aria-hidden="true"></i></button>
      <span class="mv-acoes">${b('sobe','↑','Subir',i?'':'disabled')}${b('desce','↓','Descer',i<n-1?'':'disabled')}${b('copia','<i></i>','Duplicar')}${b('tira','✕','Remover')}</span></div>
      ${ab?`<div class="mv-corpo">${campos(m,i)}</div>`:''}</div>`;
  }
  function tab(s){
    if(dono!==A.app.editor){dono=A.app.editor;busca='';volta=null;}
    const L=s.moves,v=podeVoltar(),algum=L.some(m=>abertos.has(m));
    return `<div class="form-section mv-sec"><h3 class="subheading">MOVESET DE REFERÊNCIA · ${L.length}</h3>
      <div class="mv-barra"><button type="button" class="btn btn-primary" data-action="addMove">＋ Criar Move</button><button type="button" class="btn btn-outline" data-action="toolPickMove">＋ Da Biblioteca</button>${root.POKEDEX_MOVE_PROFILES?'<button type="button" class="btn btn-outline" data-mv="pool">Gerar move pool</button>':''}
        <span class="mv-org"><select id="mvOrdem" aria-label="Organizar os Moves" ${L.length>1?'':'disabled'}><option value="">Organizar</option>${Object.entries(ORDENS).map(([k,o])=>`<option value="${k}">${o[0]}</option>`).join('')}</select>
        <input type="search" id="mvBusca" placeholder="Buscar" aria-label="Buscar na lista de Moves" value="${esc(busca)}">
        <button type="button" class="btn btn-outline btn-sm" data-mv="todos" ${L.length?'':'disabled'}>${algum?'Fechar todos':'Abrir todos'}</button>
        <button type="button" class="btn btn-outline btn-sm" data-mv="volta" ${v?'':'hidden'}>↶ Desfazer ${esc(volta?.t||'')}</button></span></div>
      <div class="repeat-list mv-lista">${L.length?L.map(row).join(''):'<div class="mv-nada">Nenhum Move ainda.</div>'}</div><div class="mv-nada" id="mvSem" ${L.length&&!L.some(m=>serve(m)||abertos.has(m))?'':'hidden'}>Nenhum Move com essa busca.</div>
      <p>Os golpes cadastrados formam o catálogo da espécie. Os golpes realmente aprendidos continuam individuais na ficha de cada personagem.</p></div>`;
  }
  /* a barra gruda rente às abas, qualquer que seja o respiro da janela */
  const cola=()=>{const b=document.getElementById('editorBody'),x=$('.mv-barra');if(b&&x)x.style.setProperty('--mvp',getComputedStyle(b).paddingTop);};
  /* redesenha a aba e devolve o foco ao mesmo botão do mesmo golpe */
  function pinta(foco,sel){const y=document.getElementById('editorBody')?.scrollTop;A.refreshEditor();const b=document.getElementById('editorBody');if(b&&y!=null)b.scrollTop=y;
    if(foco){const e=$(`[data-mv-i="${moves().indexOf(foco)}"]`);if(e){e.classList.add('mudou');e.scrollIntoView({block:'nearest'});(sel&&e.querySelector(sel+':not(:disabled)')||e.querySelector('.mv-nome')).focus({preventScroll:true});}}}
  function troca(L,t,foco,sel){volta={L:[...moves()],t};A.app.editor.model.moves=L;A.editorDirty();pinta(foco,sel);}
  function cria(m,sel){const L=moves();volta=null;busca='';abertos.add(m);L.unshift(m);A.editorDirty();A.refreshEditor();const b=document.getElementById('editorBody');b.scrollTop=0;$('[data-mv-i="0"]')?.classList.add('mudou');if(sel!==0)$('[data-move-index="0"][data-subfield="name"]')?.focus({preventScroll:true});}
  function abre(e,m,i){const on=!abertos.has(m);abertos[on?'add':'delete'](m);const y=e.getBoundingClientRect().top;e.outerHTML=row(m,i);const n=$(`[data-mv-i="${i}"]`);root.POKEDEX_GM_TOOLS_EDITOR?.();const b=document.getElementById('editorBody');b.scrollTop+=n.getBoundingClientRect().top-y;n.querySelector('.mv-nome').focus({preventScroll:true});const t=$('[data-mv=todos]');if(t)t.textContent=moves().some(x=>abertos.has(x))?'Fechar todos':'Abrir todos';}
  /* depois de digitar nos campos: só a linha de cima muda */
  function atualiza(i){const m=moves()[+i],e=$(`[data-mv-i="${i}"]`);if(!m||!e)return;const b=e.querySelector('.mv-nome b');b.textContent=m.name||'Move sem nome';b.className=m.name?'':'vazio';e.querySelector('.mv-nome small').textContent=info(m);e.querySelector('.mv-nome .gema').className='gema '+String(m.type||'normal').toLowerCase();}

  function clica(ev){
    const el=ev.target.closest('[data-mv]');if(!el||!el.closest('#editorBody'))return;ev.preventDefault();
    const e=el.closest('[data-mv-i]'),i=e?+e.dataset.mvI:-1,L=moves(),m=L[i],k=el.dataset.mv;
    if(k==='abre')abre(e,m,i);
    else if(k==='sobe'||k==='desce'){let j=i+(k==='sobe'?-1:1);while(busca&&L[j]&&!serve(L[j]))j+=k==='sobe'?-1:1;if(L[j])troca(muda(L,i,j),'a troca',m,`[data-mv=${k}]`);}
    else if(k==='copia'){const c=JSON.parse(JSON.stringify(m));volta=null;L.splice(i+1,0,c);A.editorDirty();pinta(c);}
    else if(k==='tira'){troca(L.filter(x=>x!==m),'a remoção');A.toast(`${m.name||'Move'} saiu da lista. Dá para desfazer na barra.`,'info');}
    else if(k==='pool')$('[data-mp-open]')?.click();
    else if(k==='todos'){const on=!L.some(x=>abertos.has(x));L.forEach(x=>abertos[on?'add':'delete'](x));const s=A.app.editor.dirty;A.refreshEditor();if(!s)limpo();}
    else if(k==='volta'&&podeVoltar()){const v=volta;volta=null;A.app.editor.model.moves=v.L;A.editorDirty();pinta();}
  }
  function limpo(){const a=document.getElementById('saveIndicator');if(a){a.textContent='✓ Nenhuma alteração pendente';a.className='file-note';}}
  /* arrastar pela alça, com o dedo ou o mouse: a lista se abre no lugar onde ele vai cair */
  function pega(ev){
    const h=ev.target.closest('[data-mv-alca]');if(!h||h.disabled||ev.button)return;ev.preventDefault();
    const e=h.closest('[data-mv-i]'),lista=e.parentElement,b=document.getElementById('editorBody'),de=+e.dataset.mvI,y0=e.getBoundingClientRect().top;let y=ev.clientY,vivo=true;
    lista.classList.add('arrastando');e.classList.add('na-mao');b.scrollTop+=e.getBoundingClientRect().top-y0;
    const poe=()=>{for(const o of lista.querySelectorAll('.mv-item:not(.na-mao)')){const r=o.getBoundingClientRect();if(y<r.top+r.height/2){if(e.nextElementSibling!==o)lista.insertBefore(e,o);return;}}if(lista.lastElementChild!==e)lista.append(e);};
    const passo=()=>{if(!vivo)return;const r=b.getBoundingClientRect(),t=r.top+(document.querySelector('#editorBody .mv-barra')?.offsetHeight||0)+30,f=r.bottom-50,v=y<t?-(t-y)/4:y>f?(y-f)/4:0;if(v){b.scrollTop+=Math.max(-16,Math.min(16,v));poe();}requestAnimationFrame(passo);};
    const mexe=x=>{y=x.clientY;poe();},fim=x=>{vivo=false;for(const [n,f] of [['pointermove',mexe],['pointerup',fim],['pointercancel',fim]])document.removeEventListener(n,f);
      const para=[...lista.querySelectorAll('.mv-item')].indexOf(e),L=moves(),m=L[de];lista.classList.remove('arrastando');e.classList.remove('na-mao');
      if(x.type==='pointerup'&&para!==de)troca(muda(L,de,para),'a troca',m,'[data-mv-alca]');else{const o=lista.children[de];if(o!==e)lista.insertBefore(e,para>de?o:o?.nextElementSibling||null);}};
    document.addEventListener('pointermove',mexe);document.addEventListener('pointerup',fim);document.addEventListener('pointercancel',fim);requestAnimationFrame(passo);
  }
  function posicao(el){const i=+el.closest('[data-mv-i]').dataset.mvI,L=moves(),v=Math.trunc(Number(el.value)),j=Math.max(1,Math.min(L.length,v||i+1))-1;if(j===i){el.value=i+1;return;}troca(muda(L,i,j),'a troca',L[i],'.mv-pos');}
  function setup(a,fn){
    A=a;campos=fn;new MutationObserver(cola).observe(document.getElementById('modal'),{childList:true,subtree:true});document.addEventListener('click',clica);document.addEventListener('pointerdown',pega);
    /* com o dedo na alça a tela não rola: quem se mexe é o golpe */
    document.addEventListener('touchstart',ev=>{if(ev.target.closest?.('[data-mv-alca]:not(:disabled)')&&ev.cancelable)ev.preventDefault();},{passive:false});
    document.addEventListener('change',ev=>{const t=ev.target;if(!t.closest?.('#editorBody'))return;if(t.id==='mvOrdem'&&t.value){const k=t.value;troca(ordena(moves(),k),'a ordem');}else if(t.matches('[data-mv-pos]'))posicao(t);else if(t.dataset.moveIndex!=null)atualiza(t.dataset.moveIndex);});
    document.addEventListener('input',ev=>{const t=ev.target;if(!t.closest?.('#editorBody'))return;
      if(t.id==='mvBusca'){busca=t.value;let n=0;document.querySelectorAll('#editorBody .mv-item').forEach(e=>{const m=moves()[+e.dataset.mvI],on=serve(m)||abertos.has(m);e.hidden=!on;n+=on;e.querySelector('.mv-alca').disabled=!!busca;});$('#mvSem').hidden=!!n||!moves().length;}
      else if(t.dataset.moveIndex!=null)atualiza(t.dataset.moveIndex);});
    document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.matches?.('[data-mv-pos]')){ev.preventDefault();ev.target.blur();}
      if((ev.key==='ArrowUp'||ev.key==='ArrowDown')&&ev.target.matches?.('[data-mv-alca]')){ev.preventDefault();const e=ev.target.closest('[data-mv-i]'),i=+e.dataset.mvI,j=i+(ev.key==='ArrowUp'?-1:1),L=moves();if(L[j])troca(muda(L,i,j),'a troca',L[i],'[data-mv-alca]');}});
  }
  root.POKEDEX_GM_MOVES={...api,tab,row,setup,atualiza,cria,novo:()=>cria(NOVO(A.app.editor.model.type1))};
})(typeof window!=='undefined'?window:globalThis);
