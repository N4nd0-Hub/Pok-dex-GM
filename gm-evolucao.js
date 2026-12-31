/* =========================================================================
   Pokédex GM — árvore de evolução (etapa "Evolução" do editor)
   A linha inteira aparece como árvore. Cada "+" cria um caminho novo (quantos
   quiser no mesmo Pokémon) e a placa entre dois Pokémon abre o jeito de evoluir.
   Tudo é salvo junto com a ficha, pelo RPC pokedex_save_evolution_tree.
   Cada espécie guarda em evolution: previousId, nextIds, level, requirements
   (texto) e "como" (o mesmo jeito em partes, que a Ficha usa para conferir):
     {t:'nivel|item|troca|outro', nivel, item, itemNome, texto,
      segurando, segurandoSlug, amizade, hora, clima, golpe, lugar, sexo}
   window.POKEDEX_EVOLUCAO = {setup, tab, abre, antes, depois, renderDrawer, resumo}
   ========================================================================= */
((root)=>{
  'use strict';
  /* ---------- regras puras (testadas em tests/evolucao.test.cjs) ---------- */
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const t0=v=>String(v??'').trim(),KS=['hp','atk','def','spa','spd','spe'];
  const HORAS={dia:'de dia',noite:'de noite',amanhecer:'ao amanhecer',entardecer:'ao entardecer'},SEXOS={femea:'se for fêmea',macho:'se for macho'};
  const CLIMAS=['Sunny Day','Rain Dance','Sandstorm','Hail'];
  const CONDS=['segurando','amizade','hora','clima','golpe','lugar','sexo'];
  const numero=v=>{const m=/\d{1,3}/.exec(String(v??''));return m&&Number(m[0])>0?Number(m[0]):null;};
  function texto(c){
    if(!c)return '';const L=[];
    if(c.t==='nivel')L.push(numero(c.nivel)?`Nível ${numero(c.nivel)}`:'Subir de nível');else if(c.t==='item')L.push(t0(c.itemNome)?`Usar ${t0(c.itemNome)}`:'');else if(c.t==='troca')L.push('Troca');else L.push(t0(c.texto)+(numero(c.nivel)?` (Nível ${numero(c.nivel)})`:''));
    if(t0(c.segurando))L.push(`segurando ${t0(c.segurando)}`);if(numero(c.amizade))L.push(`com amizade ${numero(c.amizade)}`);if(HORAS[c.hora])L.push(HORAS[c.hora]);
    if(t0(c.clima))L.push(`durante ${t0(c.clima)}`);if(t0(c.golpe))L.push(`sabendo ${t0(c.golpe)}`);if(t0(c.lugar))L.push(`em ${t0(c.lugar)}`);if(SEXOS[c.sexo])L.push(SEXOS[c.sexo]);
    return L.filter(Boolean).join(', ').slice(0,300);
  }
  const falta=c=>!c?'o jeito de evoluir':c.t==='item'&&!t0(c.itemNome)?'qual item usar':c.t==='outro'&&!t0(c.texto)?'como evolui':c.t==='nivel'&&!numero(c.nivel)&&!CONDS.some(k=>t0(c[k]))?'o nível ou uma condição':CONDS.some(k=>c[k]==='')?'uma condição que ficou em branco':'';
  /* cadastros antigos só têm texto: tenta separar em partes */
  function leComo(e,itens=[]){
    if(e?.como?.t)return {...e.como};const r=t0(e?.requirements),n=numero(e?.level);if(!r&&!n)return null;
    const lv=/^(?:n[ií]vel|lv\.?|lvl|level)?\s*(\d{1,3})$/i.exec(r);if(!r||lv)return {t:'nivel',nivel:lv?Number(lv[1]):n};
    const it=x=>itens.find(i=>norm(i.nome)===norm(x));let m;
    if((m=it(r.replace(/^usar\s+/i,''))))return {t:'item',item:m.slug,itemNome:m.nome};
    if((m=/^troca(?:\s+segurando\s+(?:uma?\s+)?(.+))?$/i.exec(r))){const h=m[1]&&it(m[1]);return {t:'troca',...(m[1]?{segurando:h?h.nome:m[1],segurandoSlug:h?h.slug:''}:{})};}
    if((m=/^aprender\s+(.+)$/i.exec(r)))return {t:'nivel',nivel:n,golpe:m[1]};
    return {t:'outro',texto:r,...(n?{nivel:n}:{})};
  }
  const parte=s=>String(s||'').split(/\s*(?:→|->|;|,|\||\/|&)\s*/).map(t0).filter(Boolean);
  /* quem é a pré-evolução de cada um. O nome escrito vale mais que um ID antigo quando aponta para outro Pokémon que existe */
  function parentes(L){
    const id=new Map(L.map(s=>[s.id,s])),nome=new Map();for(const s of L)for(const k of [s.name,s.slug])if(norm(k)&&!nome.has(norm(k)))nome.set(norm(k),s);
    const pai=new Map(),torto=new Set();
    for(const s of L){const e=s.evolution||{},a=e.previousId&&id.get(e.previousId),b=t0(e.previous)&&nome.get(norm(e.previous));
      if(b&&b!==s){pai.set(s.id,b.id);if(e.previousId!==b.id)torto.add(s.id);}else if(a&&a!==s)pai.set(s.id,a.id);else if(t0(e.previous)&&!b)pai.set(s.id,'ext:'+norm(e.previous));}
    for(const s of L){const e=s.evolution||{},F=[...(e.nextIds||[]).map(x=>id.get(x)),...((e.nextIds||[]).some(x=>id.has(x))?[]:parte(e.next).map(n=>nome.get(norm(n))))];for(const f of F)if(f&&f!==s&&!pai.has(f.id)){pai.set(f.id,s.id);torto.add(f.id);}}
    for(const k of pai.keys()){const v=new Set([k]);let x=pai.get(k);while(x&&!v.has(x)){v.add(x);x=pai.get(x);}if(x)pai.delete(k);}
    return {id,pai,torto};
  }
  const noDe=(s,pai,itens)=>({id:s.id,tipo:'sp',pai:pai||null,como:pai?leComo(s.evolution,itens):null,mudou:false,nome:s.name});
  /* junta na árvore a família inteira de um Pokémon */
  function junta(T,L,id,itens){
    const P=parentes(L);let r=id;while(P.pai.get(r))r=P.pai.get(r);
    if(r.startsWith('ext:')){if(!T.nos.has(r)){const f=L.find(s=>P.pai.get(s.id)===r);T.nos.set(r,{id:r,tipo:'ext',pai:null,nome:t0(f.evolution.previous)});}}
    const fila=[r];while(fila.length){const x=fila.shift(),s=P.id.get(x);if(s&&!T.nos.has(x)){T.nos.set(x,noDe(s,P.pai.get(x),itens));if(P.torto.has(x))T.torto.add(x);}
      const o=s?.evolution?.nextIds||[];L.filter(c=>P.pai.get(c.id)===x).sort((a,b)=>(o.indexOf(a.id)+1||99)-(o.indexOf(b.id)+1||99)).forEach(c=>fila.push(c.id));}
    return T;
  }
  const monta=(L,id,itens=[])=>junta({nos:new Map(),atual:id,suja:false,torto:new Set()},L,id,itens);
  const filhos=(T,id)=>[...T.nos.values()].filter(n=>n.pai===id);
  const raiz=(T,id)=>{let n=T.nos.get(id);while(n?.pai&&T.nos.has(n.pai))n=T.nos.get(n.pai);return n;};
  const descende=(T,id,de)=>{let n=T.nos.get(id);while(n){if(n.id===de)return true;n=n.pai&&T.nos.get(n.pai);}return false;};
  const fundo=(T,id)=>{let n=T.nos.get(id),d=0;while(n?.pai&&T.nos.get(n.pai)&&T.nos.get(n.pai).tipo!=='ext'){d++;n=T.nos.get(n.pai);}return d;};
  /* cada árvore tem um chainId; a que se separou ganha outro */
  function linhas(T,L,nova){if(T.linhas)return T.linhas;const R=T.linhas=new Map(),usadas=new Set(),principal=raiz(T,T.atual).id,rs=[principal,...[...T.nos.values()].filter(n=>!n.pai).map(n=>n.id)];
    for(const r of rs){if(R.has(r))continue;let c='';for(const n of T.nos.values()){const k=L.find(s=>s.id===n.id)?.evolution?.chainId;if(k&&!usadas.has(k)&&raiz(T,n.id).id===r){c=k;break;}}c||=nova();usadas.add(c);R.set(r,c);}return R;}
  /* evolution completa de um nó, preservando o que não é da árvore */
  function evolucao(T,n,L,novaLinha){
    const s=L.find(x=>x.id===n.id),e=s?.evolution||{},p=n.pai&&T.nos.get(n.pai),F=filhos(T,n.id),c=linhas(T,L,novaLinha).get(raiz(T,n.id).id);
    const o={...e,chainId:c,stage:fundo(T,n.id),previousId:p&&p.tipo!=='ext'?p.id:null,previous:p?p.nome:'',nextIds:F.map(x=>x.id),next:F.map(x=>x.nome).join(' / ')};
    if(!p){o.level=n.solto?'':e.level||'';o.requirements=n.solto?'':e.requirements||'';delete o.como;}
    else if(n.mudou||n.tipo==='novo'){o.level=numero(n.como?.nivel)&&n.como.t!=='item'&&n.como.t!=='troca'?String(numero(n.como.nivel)):'';o.requirements=texto(n.como);o.como=limpa(n.como);}
    return o;
  }
  function limpa(c){const o={};for(const [k,v] of Object.entries(c||{}))if(v!==''&&v!=null)o[k]=/^(nivel|amizade)$/.test(k)?numero(v):t0(v);return o;}
  const canon=e=>JSON.stringify([e.previousId||null,t0(e.previous),t0(e.next),[...(e.nextIds||[])].sort(),t0(e.level),t0(e.requirements),e.como?Object.entries(e.como).sort():null,e.chainId||'',Number(e.stage)||0]);
  /* só o que mudou */
  const saida=(T,L,novaLinha)=>{if(!T.suja)return [];T.linhas=null;const R=[];for(const n of T.nos.values()){if(n.tipo==='ext')continue;const s=L.find(x=>x.id===n.id),ev=evolucao(T,n,L,novaLinha);if(!s||canon(ev)!==canon(s.evolution||{}))R.push({no:n,evolution:ev});}return R;};
  function escala(st,alvo){const b=KS.reduce((a,k)=>a+(Number(st?.[k])||0),0)||300,o={};let t=0;for(const k of KS){o[k]=Math.max(1,Math.min(255,Math.round((Number(st?.[k])||50)*alvo/b)));t+=o[k];}const m=[...KS].sort((a,c)=>o[c]-o[a])[0];o[m]=Math.max(1,Math.min(255,o[m]+alvo-t));return o;}
  const alvoBst=(b,sobe)=>Math.max(150,Math.min(720,Math.round(b*(sobe?(b<350?1.38:1.3):.7)/5)*5));
  const regras={norm,texto,falta,leComo,parentes,monta,junta,filhos,raiz,descende,fundo,saida,escala,alvoBst,limpa,HORAS,SEXOS,CLIMAS};
  if(typeof module!=='undefined'&&module.exports){module.exports=regras;return;}

  /* ---------- tela ---------- */
  let A=null;const esc=s=>A.esc(String(s??'')),ed=()=>A.app.editor,I=()=>root.POKEDEX_ITENS,$=s=>document.querySelector(s);
  const itens=()=>I()?.todos()||[],vivos=()=>{const e=ed(),L=(A.app.items||[]).filter(s=>s.status!=='archived');if(!e)return L;const m=e.model;return L.some(s=>s.id===m.id)?L.map(s=>s.id===m.id?{...s,name:m.name||s.name,slug:m.slug,type1:m.type1,type2:m.type2,baseStats:m.baseStats}:s):[...L,m];};
  let ui={sel:null,modo:'',busca:'',de:null};
  function arvore(){const e=ed();if(!e.evo||e.evo.atual!==e.model.id){e.evo=monta(vivos(),e.model.id,itens());ui={sel:null,modo:'',busca:'',de:null};}
    const n=e.evo.nos.get(e.model.id);if(n)n.nome=e.model.name||'Novo Pokémon';return e.evo;}
  const dados=n=>n.tipo==='novo'?{name:n.nome,type1:n.novo.type1,type2:n.novo.type2,baseStats:n.novo.baseStats,status:'novo'}:n.tipo==='ext'?{name:n.nome,status:'oficial'}:n.id===ed()?.model.id?ed().model:vivos().find(s=>s.id===n.id)||{name:n.nome};
  const slugOf=n=>A.slug(n);
  const arte=(n,d)=>n.tipo==='novo'?(n.novo.url?`<img src="${esc(n.novo.url)}" alt="">`:'<i class="ei e20"></i>'):n.tipo==='ext'?`<img data-ofi="${esc(slugOf(n.nome))}" alt="">`:n.id===ed()?.model.id?(d.coverArtId?`<img data-asset="${esc(d.coverArtId)}" alt="">`:'<i class="ei e20"></i>'):A.artTag(d);
  const gema=t=>t?`<i class="gema ${esc(t.toLowerCase())}" title="${esc(t)}"></i>`:'';
  const ICO={nivel:8,item:9,troca:10,outro:11,segurando:12,amizade:13,hora:14,clima:15,golpe:16,lugar:17,sexo:18};
  const iconeComo=c=>{if(c?.t==='item'){const u=I()?.icone(c.item);if(u)return `<img class="ev-it" src="${esc(u)}" alt="">`;}return `<i class="ei e${ICO[c?.t]??11}"></i>`;};
  function carta(T,n,estatico){const d=dados(n),st={novo:'Novo',draft:'Rascunho',oficial:'Oficial'}[d.status]||'',meu=!estatico&&n.id===T.atual;
    return `<button type="button" class="ev-no${meu?' eu':''}${!estatico&&ui.modo==='no'&&ui.sel===n.id?' sel':''}" ${estatico?(n.tipo==='sp'?`data-action="detail" data-id="${esc(n.id)}" data-is-form="0"`:'disabled'):`data-ev="no" data-id="${esc(n.id)}"`}><span class="ev-arte">${arte(n,d)}</span><b>${esc(d.name||'Novo Pokémon')}</b><span class="ev-tipos">${gema(d.type1)}${gema(d.type2)}</span>${st?`<em class="${esc(d.status)}">${st}</em>`:''}</button>`;}
  function ramo(T,n,estatico){
    const F=filhos(T,n.id);
    return `<div class="ev-ramo"><div class="ev-caixa">${carta(T,n,estatico)}${estatico?'':`<button type="button" class="ev-mais${ui.modo==='mais'&&ui.de===n.id?' sel':''}" data-ev="mais" data-id="${esc(n.id)}" aria-label="Nova evolução de ${esc(n.nome)}" title="${F.length?'Outro caminho':'Nova evolução'}">+</button>`}</div>${F.length?`<div class="ev-filhos">${F.map(f=>{const m=f.mudou||f.tipo==='novo'?texto(f.como):t0(vivos2(f)?.evolution?.requirements)||texto(f.como),x=falta(f.como);
      return `<div class="ev-passo"><${estatico?'span':'button type="button"'} class="ev-como${x?' falta':''}${!estatico&&ui.modo==='como'&&ui.sel===f.id?' sel':''}" data-ev="como" data-id="${esc(f.id)}">${iconeComo(f.como)}<span>${esc(m||'Como evolui?')}</span></${estatico?'span':'button'}>${ramo(T,f,estatico)}</div>`;}).join('')}</div>`:''}</div>`;
  }
  const vivos2=n=>A.visible().find(s=>s.id===n.id);
  function tab(){
    const T=arvore(),r=raiz(T,T.atual),torto=[...T.torto].filter(i=>T.nos.has(i)&&!T.suja).map(i=>T.nos.get(i).nome);
    return `<div class="ev"><div class="ev-topo"><h3>Linha evolutiva</h3><p>Toque num Pokémon, na placa do meio ou no <b>+</b>. Dois ou mais <b>+</b> no mesmo Pokémon fazem uma evolução dividida.</p></div>
      ${torto.length?`<div class="ev-conserto"><span>A ligação de <b>${esc(torto.join(', '))}</b> está incompleta no cadastro.</span><button type="button" class="btn btn-sm px-ouro" data-ev="conserta">Corrigir</button></div>`:''}
      <div class="ev-mapa" tabindex="0">${r.tipo!=='ext'?`<button type="button" class="ev-pre${ui.modo==='pre'?' sel':''}" data-ev="pre" data-id="${esc(r.id)}"><b>+</b><span>Pré-evolução</span></button>`:''}${ramo(T,r)}</div>
      <div id="evPainel">${painel(T)}</div></div>`;
  }
  /* ---------- painéis ---------- */
  const cab=(t,s='')=>`<header><b>${t}</b>${s?`<small>${s}</small>`:''}<button type="button" class="mv-b" data-ev="fecha" aria-label="Fechar">✕</button></header>`;
  function painel(T){
    if(ui.modo==='mais'||ui.modo==='pre')return pMais(T);const n=T.nos.get(ui.sel);if(!n)return '';
    return ui.modo==='como'?pComo(T,n):n.tipo==='novo'?pNovo(T,n):pNo(T,n);
  }
  function achados(T){
    const pre=ui.modo==='pre',q=norm(ui.busca),P=parentes(vivos()),alvo=ui.de;
    const L=vivos().filter(s=>s.id!==alvo&&(!q||norm(s.name+' '+s.type1+' '+(s.type2||'')).includes(q))&&!(T.nos.has(s.id)&&(pre?descende(T,s.id,alvo):descende(T,alvo,s.id)||T.nos.get(s.id).pai===alvo))).sort((a,b)=>a.name.localeCompare(b.name));
    return L.slice(0,60).map(s=>{const k=P.pai.get(s.id),p=k&&(P.id.get(k)||{name:t0(s.evolution.previous)});return `<button type="button" class="ev-op" data-ev="liga" data-id="${esc(s.id)}"><span class="ev-arte">${A.artTag(s)}</span><b>${esc(s.name)}</b><small>${!pre&&p?'hoje evolui de '+esc(p.name):gema(s.type1)+gema(s.type2)}</small></button>`;}).join('')||'<p class="ev-vazio">Nenhum Pokémon com esse nome.</p>';
  }
  function pMais(T){const pre=ui.modo==='pre',a=T.nos.get(ui.de)?.nome||'';
    return `<section class="ev-painel">${cab(pre?`Quem evolui para ${esc(a)}?`:`${esc(a)} evolui para…`)}<div class="ev-dois"><button type="button" class="ev-cria" data-ev="novo"><i class="ei e20"></i><span><b>Criar Pokémon novo</b><small>Tipos e atributos já começam prontos</small></span></button>
      ${pre?`<div class="ev-ofi"><label for="evOfi">Pokémon oficial</label><div><input id="evOfi" list="evOfiNomes" placeholder="Ex.: Eevee" autocomplete="off"><button type="button" class="btn" data-ev="oficial">Usar</button></div><datalist id="evOfiNomes"></datalist></div>`:''}</div>
      <label class="ev-rot" for="evBusca">Ou escolha um que já existe</label><input id="evBusca" type="search" placeholder="Buscar nome ou tipo" value="${esc(ui.busca)}" autocomplete="off"><div class="ev-lista" id="evLista">${achados(T)}</div></section>`;}
  function pNo(T,n){const eu=n.id===T.atual,d=dados(n),pai=n.pai&&T.nos.get(n.pai);
    const outros=[...T.nos.values()].filter(x=>x.id!==n.pai&&!descende(T,x.id,n.id)&&raiz(T,x.id)===raiz(T,n.id));
    return `<section class="ev-painel">${cab(esc(d.name||'Novo Pokémon'),eu?'este Pokémon':n.tipo==='ext'?'Pokémon oficial':'')}<div class="ev-acoes">
      <button type="button" class="btn btn-primary" data-ev="mais" data-id="${esc(n.id)}">+ ${filhos(T,n.id).length?'Outro caminho':'Nova evolução'}</button>
      ${n.tipo==='sp'&&!eu?`<button type="button" class="btn" data-ev="abre" data-id="${esc(n.id)}">Abrir ficha</button>`:''}
      ${pai?`<button type="button" class="btn" data-ev="como" data-id="${esc(n.id)}">Jeito de evoluir</button>`:''}
      ${pai||n.tipo==='ext'?`<button type="button" class="btn btn-danger" data-ev="tira" data-id="${esc(n.id)}">Tirar da linha</button>`:''}</div>
      ${n.tipo!=='ext'&&outros.length?`<label class="ev-rot">Passar a evoluir de<select data-ev-muda="${esc(n.id)}"><option value="">${pai?esc(pai.nome):'ninguém (é o primeiro)'}</option>${outros.map(x=>`<option value="${esc(x.id)}">${esc(x.nome)}</option>`).join('')}</select></label>`:''}</section>`;}
  function pNovo(T,n){const v=n.novo,b=A.statsTotal(v.baseStats),op=(x,vz)=>(vz?'<option value="">Nenhum</option>':'')+A.TYPES.map(t=>`<option ${t===x?'selected':''}>${t}</option>`).join(''),viz=T.nos.get(v.base);
    return `<section class="ev-painel">${cab('Pokémon novo','entra como rascunho')}<div class="ev-novo"><label class="ev-foto" title="Escolher arte">${v.url?`<img src="${esc(v.url)}" alt="">`:'<i class="ei e20"></i><small>Arte</small>'}<input type="file" accept="image/png,image/jpeg,image/webp" data-ev-arte></label>
      <div class="ev-campos"><label class="lg">Nome<input data-ev-n="nome" value="${esc(n.nome==='Novo Pokémon'?'':n.nome)}" maxlength="120" autocomplete="off"></label><label>Type 1<select data-ev-n="type1">${op(v.type1)}</select></label><label>Type 2<select data-ev-n="type2">${op(v.type2,1)}</select></label>
      <label class="lg">BST <b id="evBst">${b}</b><input type="range" min="150" max="720" step="5" value="${b}" data-ev-n="bst" style="--v:${(b-150)/5.7}%"></label></div></div>
      ${viz&&viz.tipo==='sp'?`<div class="ev-copia"><span>Copiar de ${esc(viz.nome)}</span><label><input type="checkbox" data-ev-n="ab" ${v.ab?'checked':''}> Abilities</label><label><input type="checkbox" data-ev-n="mv" ${v.mv?'checked':''}> Moves</label></div>`:''}
      <div class="ev-acoes">${n.pai?`<button type="button" class="btn" data-ev="como" data-id="${esc(n.id)}">Jeito de evoluir</button>`:''}<button type="button" class="btn" data-ev="mais" data-id="${esc(n.id)}">+ Evolução dele</button><button type="button" class="btn btn-danger" data-ev="tira" data-id="${esc(n.id)}">Excluir</button></div></section>`;}
  function campoItem(k,nome,slug){const u=slug&&I()?.icone(slug);return `<button type="button" class="ev-item${nome?'':' vazio'}" data-ev="item" data-k="${k}">${u?`<img src="${esc(u)}" alt="">`:'<i class="ei e7"></i>'}<span><b>${esc(nome||'Escolher item')}</b><small>${nome?'Trocar':'ou criar um novo'}</small></span></button>`;}
  function pComo(T,n){
    const c=n.como||{},pai=T.nos.get(n.pai),NC={segurando:'Segurando item',amizade:'Amizade',hora:'Horário',clima:'Clima',golpe:'Sabendo um Move',lugar:'Lugar',sexo:'Sexo'},NB={nivel:'Subir de nível',item:'Usar item',troca:'Troca',outro:'Outro jeito'};
    const F={segurando:()=>campoItem('segurando',c.segurando,c.segurandoSlug),amizade:()=>`<input type="number" min="1" max="255" inputmode="numeric" data-ev-c="amizade" value="${esc(c.amizade??'')}" placeholder="220" aria-label="Amizade mínima">`,
      hora:()=>chips('hora',{dia:'Dia',noite:'Noite',amanhecer:'Amanhecer',entardecer:'Entardecer'}),clima:()=>chips('clima',Object.fromEntries(CLIMAS.map(x=>[x,x]))),sexo:()=>chips('sexo',{femea:'Fêmea',macho:'Macho'}),
      golpe:()=>`<input list="evMoves" data-ev-c="golpe" value="${esc(c.golpe||'')}" placeholder="Ex.: Ancient Power" aria-label="Move" autocomplete="off"><datalist id="evMoves"></datalist>`,lugar:()=>`<input data-ev-c="lugar" value="${esc(c.lugar||'')}" maxlength="60" placeholder="Ex.: Caverna Cristal" aria-label="Lugar">`};
    const chips=(k,O)=>`<div class="ev-chips">${Object.entries(O).map(([v,t])=>`<button type="button" class="${c[k]===v?'on':''}" aria-pressed="${c[k]===v}" data-ev="valor" data-k="${k}" data-v="${esc(v)}">${t}</button>`).join('')}</div>`;
    const on=CONDS.filter(k=>c[k]!=null);
    return `<section class="ev-painel">${cab(`${esc(pai?.nome||'')} → ${esc(n.nome)}`,'jeito de evoluir')}
      <div class="ev-bases">${Object.entries(NB).map(([k,t])=>`<button type="button" class="${c.t===k?'on':''}" aria-pressed="${c.t===k}" data-ev="base" data-k="${k}"><i class="ei e${ICO[k]}"></i><b>${t}</b></button>`).join('')}</div>
      ${c.t==='nivel'?`<div class="ev-nivel"><label for="evNivel">Nível</label><input id="evNivel" type="number" min="1" max="100" inputmode="numeric" data-ev-c="nivel" value="${esc(c.nivel??'')}" placeholder="—"><input type="range" min="1" max="100" data-ev-c="nivel" value="${esc(c.nivel||1)}" style="--v:${c.nivel||1}%" aria-label="Nível"></div>`:''}
      ${c.t==='item'?campoItem('item',c.itemNome,c.item):''}${c.t==='outro'?`<label class="ev-rot">O que precisa acontecer<input data-ev-c="texto" value="${esc(c.texto||'')}" maxlength="200" placeholder="Ex.: Ser derrotado na Caverna"></label>`:''}
      ${c.t?`<div class="ev-conds"><span class="ev-rot">Só se… (opcional)</span><div class="ev-cs">${CONDS.filter(k=>!(c.t==='item'&&k==='segurando')).map(k=>`<button type="button" class="${c[k]!=null?'on':''}" aria-pressed="${c[k]!=null}" data-ev="cond" data-k="${k}"><i class="ei e${ICO[k]}"></i>${NC[k]}</button>`).join('')}</div>
      ${on.map(k=>`<div class="ev-cv"><span>${NC[k]}</span>${F[k]()}</div>`).join('')}</div>`:''}
      <p class="ev-frase${falta(c.t?c:null)?' falta':''}" id="evFrase">${frase(n)}</p></section>`;}
  const frase=n=>{const f=falta(n.como?.t?n.como:null);return f?`Falta escolher ${f}.`:esc(texto(n.como));};

  function suja(){const T=ed().evo;T.suja=true;A.editorDirty();}
  function pinta(foco){const b=$('#editorBody');if(!b||ed()?.tab!=='evo')return;const y=b.scrollTop,x=$('#editorBody .ev-mapa')?.scrollLeft||0;b.innerHTML=tab();A.hydrateArt(b);b.scrollTop=y;const m=$('#editorBody .ev-mapa');if(m)m.scrollLeft=x;depoisPinta();root.POKEDEX_GM_EDITOR?.lado();
    if(foco){const p=$('.ev-painel'),R=(root.innerWidth<=780?$('.ed'):b).getBoundingClientRect();if(p){p.scrollIntoView({block:p.offsetHeight>R.height-130?'start':'nearest'});if(root.innerWidth<=780)p.scrollIntoView({block:'start'});}if(typeof foco==='string')$(foco)?.focus({preventScroll:true});}}
  let oficiais=null,golpes=null;const artes=new Map();
  function depoisPinta(){
    document.querySelectorAll('img[data-ofi]').forEach(async i=>{const s=i.dataset.ofi;i.removeAttribute('data-ofi');if(!artes.has(s))artes.set(s,fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(s)}/`).then(r=>r.ok?r.json():null).then(p=>p?.sprites?.other?.['official-artwork']?.front_default||p?.sprites?.front_default||'').catch(()=>''));const u=await artes.get(s);if(u)i.src=u;else i.remove();});
    if($('#evOfiNomes')){(oficiais||=Promise.all([fetch('https://pokeapi.co/api/v2/pokemon-species?limit=2000').then(r=>r.json()),root.POKEDEX_LEITOR.formas()]).then(([d,F])=>[...d.results.map(x=>x.name),...F.map(f=>f.api)].map(x=>x.split('-').map(p=>p[0].toUpperCase()+p.slice(1)).join(' '))).catch(()=>{oficiais=null;return [];})).then(L=>{const d=$('#evOfiNomes');if(d)d.innerHTML=L.map(n=>`<option value="${esc(n)}">`).join('');});}
    if($('#evMoves')){(golpes||=Promise.resolve(root.POKEDEX_MOVE_LOOKUP?.names(A.app.moveLibrary)).catch(()=>[])).then(L=>{const d=$('#evMoves');if(d)d.innerHTML=(L||[]).map(n=>`<option value="${esc(n)}">`).join('');});}
    /* linhas longas: deixa o Pokémon aberto à vista */
    const m=$('#editorBody .ev-mapa'),e=m?.querySelector('.ev-no.eu');if(m&&e&&!m.dataset.visto){m.dataset.visto=1;if(!m.scrollLeft)m.scrollLeft=Math.max(0,e.getBoundingClientRect().left-m.getBoundingClientRect().left-90);}
  }
  const cabe=T=>{if([...T.nos.values()].filter(n=>raiz(T,n.id)===raiz(T,T.atual)).length<24)return true;A.toast('A árvore já tem 24 Pokémon.','warning');return false;};
  function novoNo(T,ref,sobe){
    const d=dados(ref),b=d.baseStats?A.statsTotal(d.baseStats):sobe?300:450,alvo=alvoBst(b<60?300:b,sobe);
    return {id:crypto.randomUUID(),tipo:'novo',pai:null,como:null,mudou:true,nome:'Novo Pokémon',novo:{base:ref.id,type1:d.type1||'Normal',type2:d.type2||'',baseStats:escala(d.baseStats,alvo),classification:ref.tipo==='ext'?'fakemon':d.classification&&d.classification!=='official'?d.classification:'fakemon',ab:ref.tipo==='sp',mv:ref.tipo==='sp',arquivo:null,url:''}};
  }
  const comoPadrao=(T,pai)=>{const n=T.nos.get(pai),a=numero(n?.como?.nivel);return {t:'nivel',nivel:a?Math.min(100,a+16):16};};
  function liga(T,id,pai){const n=T.nos.get(id);n.pai=pai;n.solto=false;n.mudou=true;if(!n.como?.t)n.como=comoPadrao(T,pai);}
  function clica(ev){
    const b=ev.target.closest('[data-ev]');if(!b||!b.closest('#editorBody')||!ed())return;ev.preventDefault();const T=arvore(),k=b.dataset.ev,id=b.dataset.id,n=T.nos.get(id||ui.sel),abre=(m,o={})=>{ui={sel:null,modo:m,busca:'',de:null,...o};};
    if(k==='no'){ui.modo==='no'&&ui.sel===id?abre(''):abre('no',{sel:id});pinta(1);}
    else if(k==='como'){abre('como',{sel:id});pinta(1);}
    else if(k==='mais'||k==='pre'){if(!cabe(T))return;abre(k,{de:id});pinta(1);}
    else if(k==='fecha'){abre('');pinta();}
    else if(k==='conserta'){suja();pinta();A.toast('Ligação corrigida. Salve para gravar.','success');}
    else if(k==='novo'){const ref=T.nos.get(ui.de),pre=ui.modo==='pre',x=novoNo(T,ref,!pre);T.nos.set(x.id,x);if(pre)liga(T,ref.id,x.id);else liga(T,x.id,ref.id);suja();abre('no',{sel:x.id});pinta('[data-ev-n="nome"]');}
    else if(k==='liga'){const pre=ui.modo==='pre',de=ui.de;junta(T,vivos(),id,itens());if(pre){liga(T,de,id);abre('como',{sel:de});}else{liga(T,id,de);abre('como',{sel:id});}suja();pinta(1);}
    else if(k==='oficial'){const v=$('#evOfi').value.trim();if(v.length<2)return A.toast('Escreva o nome do Pokémon oficial.','warning');const x={id:'ext:'+norm(v),tipo:'ext',pai:null,nome:v},de=ui.de;T.nos.set(x.id,x);liga(T,de,x.id);suja();abre('como',{sel:de});pinta(1);}
    else if(k==='tira'){if(n.tipo==='novo'){for(const f of filhos(T,n.id)){f.pai=n.pai;f.mudou=true;f.solto=!n.pai;if(!n.pai)f.como=null;}T.nos.delete(n.id);}else if(n.tipo==='ext'){for(const f of filhos(T,n.id)){f.pai=null;f.solto=f.mudou=true;f.como=null;}T.nos.delete(n.id);}else{n.pai=null;n.solto=n.mudou=true;n.como=null;}suja();abre('');pinta();A.toast(`${n.nome} saiu da linha.`,'info');}
    else if(k==='abre'){const e=ed();if(e.dirty&&!confirm('Há alterações não salvas aqui. Abrir a outra ficha e descartar?'))return;e.dirty=false;A.openEditor(id);ed().tab='evo';A.renderEditor();}
    else if(k==='base'){const c=n.como||{},t=b.dataset.k,novo={t};for(const q of CONDS)if(c[q]!=null&&!(t==='item'&&q==='segurando'))novo[q]=c[q];if(c.segurandoSlug&&novo.segurando)novo.segurandoSlug=c.segurandoSlug;if(t==='nivel')novo.nivel=c.nivel||comoPadrao(T,n.pai).nivel;if(t==='item'){novo.item=c.item||'';novo.itemNome=c.itemNome||'';}if(t==='outro')novo.texto=c.texto||'';n.como=novo;n.mudou=true;suja();pinta(t==='item'&&!novo.item?1:t==='outro'?'[data-ev-c="texto"]':1);if(t==='item'&&!novo.item)pedeItem(n,'item');}
    else if(k==='cond'){const c=n.como,q=b.dataset.k;if(c[q]!=null){delete c[q];if(q==='segurando')delete c.segurandoSlug;}else{c[q]={amizade:220,hora:'noite',clima:'Rain Dance',sexo:'femea'}[q]??'';}n.mudou=true;suja();pinta(c[q]===''&&q!=='segurando'?`[data-ev-c="${q}"]`:1);if(q==='segurando'&&c[q]==='')pedeItem(n,'segurando');}
    else if(k==='valor'){n.como[b.dataset.k]=b.dataset.v;n.mudou=true;suja();pinta();}
    else if(k==='item')pedeItem(n,b.dataset.k);
  }
  function pedeItem(n,k){I().escolhe(i=>{if(!ed()?.evo||!n.como)return;if(k==='item'){n.como.item=i.slug;n.como.itemNome=i.nome;}else{n.como.segurando=i.nome;n.como.segurandoSlug=i.slug;}n.mudou=true;suja();pinta(1);},{uso:k==='item'?'evo':'segurar',para:n.nome,de:arvore().nos.get(n.pai)?.nome});}
  function digita(ev){
    const t=ev.target;if(!t.closest?.('#editorBody .ev')||!ed())return;const T=arvore(),n=T.nos.get(ui.sel);
    if(t.id==='evBusca'){ui.busca=t.value;$('#evLista').innerHTML=achados(T);A.hydrateArt($('#evLista'));return;}
    if(t.dataset.evC&&n?.como){const k=t.dataset.evC;n.como[k]=t.value;n.mudou=true;if(k==='nivel')document.querySelectorAll('[data-ev-c="nivel"]').forEach(x=>{if(x!==t)x.value=t.value||1;if(x.type==='range')x.style.setProperty('--v',(t.value||1)+'%');});suja();const f=$('#evFrase');f.innerHTML=frase(n);f.classList.toggle('falta',!!falta(n.como));const p=$(`#editorBody .ev-como[data-id="${CSS.escape(n.id)}"]`);if(p){p.querySelector('span').textContent=texto(n.como)||'Como evolui?';p.classList.toggle('falta',!!falta(n.como));}return;}
    const k=t.dataset.evN;if(!k||n?.tipo!=='novo'||t.type==='checkbox'&&ev.type==='input')return;
    if(k==='nome'){n.nome=t.value.trim()||'Novo Pokémon';const c=$(`#editorBody .ev-no[data-id="${CSS.escape(n.id)}"] b`);if(c)c.textContent=n.nome;}
    else if(k==='bst'){const r=T.nos.get(n.novo.base);n.novo.baseStats=escala((r&&dados(r).baseStats)||n.novo.baseStats,Number(t.value));$('#evBst').textContent=A.statsTotal(n.novo.baseStats);t.style.setProperty('--v',(t.value-150)/5.7+'%');}
    else if(k==='ab'||k==='mv')n.novo[k]=t.checked;
    else{n.novo[k]=t.value;if(n.novo.type1===n.novo.type2)n.novo.type2='';if(ev.type==='change')setTimeout(()=>pinta(),0);}
    suja();
  }
  function muda(ev){const t=ev.target;if(!t.closest?.('#editorBody .ev')||!ed())return;const T=arvore();
    if(t.dataset.evMuda&&t.value){liga(T,t.dataset.evMuda,t.value);suja();ui={sel:t.dataset.evMuda,modo:'como',busca:'',de:null};pinta(1);return;}
    if(t.matches('[data-ev-arte]')){const f=t.files?.[0],n=T.nos.get(ui.sel);if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>10485760)return A.toast('Use PNG, JPEG ou WebP de até 10 MB.','error');if(n.novo.url)URL.revokeObjectURL(n.novo.url);n.novo.arquivo=f;n.novo.url=URL.createObjectURL(f);suja();pinta();return;}
    if(t.dataset.evN)digita(ev);}

  /* ---------- salvar junto com a ficha ---------- */
  const nova=()=>crypto.randomUUID();
  function antes(e){
    const T=e.evo;if(!T||e.oculto||!T.suja)return;const eu=T.nos.get(e.model.id);if(eu)eu.nome=e.model.name;const L=vivos(),usados=new Set(L.map(s=>s.slug));
    for(const n of T.nos.values()){if(n.tipo==='novo'){if(n.nome==='Novo Pokémon'||!A.slug(n.nome))throw Error('Um Pokémon novo da linha evolutiva está sem nome.');let s=A.slug(n.nome);if(usados.has(s))throw Error(`Já existe um Pokémon chamado ${n.nome}.`);usados.add(s);n.novo.slug=s;}
      if(n.pai&&n.mudou&&falta(n.como))throw Error(`Evolução de ${n.nome}: falta escolher ${falta(n.como)}.`);}
    const m=saida(T,L,nova);T.pronto=m;const x=m.find(r=>r.no.id===e.model.id);if(x)e.model.evolution=x.evolution;
  }
  const emDia=s=>!!(s&&s.status==='published'&&s.publishedRevision!=null&&Number(s.revision)===Number(s.publishedRevision)&&!s.repository?.sourceOnly);
  const item=id=>(A.app.items||[]).find(s=>s.id===id);
  async function escondido(id,faz){const antes=A.app.editor;try{const e=A.montaEditor(id);e.oculto=true;A.app.editor=e;if(e.repositoryArtLoading)await e.repositoryArtLoading;await faz(e);await A.saveDraft(false);}finally{A.app.editor=antes;}}
  async function depois(e){
    const T=e.evo;if(!T||e.oculto||!T.suja)return null;const M=(T.pronto||[]).filter(r=>r.no.id!==e.model.id),avisos=[];if(!M.length){T.suja=false;return {avisos,novos:[]};}
    const demo=A.app.mode==='demo',base=n=>{const r=T.nos.get(n.novo.base),s=r&&(r.id===e.model.id?e.model:item(r.id));return s||{};},cp=x=>JSON.parse(JSON.stringify(x||[]));
    const ficha=n=>({id:n.id,name:n.nome,slug:n.novo.slug,classification:n.novo.classification,type1:n.novo.type1,type2:n.novo.type2,baseStats:n.novo.baseStats,abilities:n.novo.ab?cp(base(n).abilities).filter(a=>a.name):[],moves:n.novo.mv?cp(base(n).moves):[]});
    const novos=M.filter(r=>r.no.tipo==='novo');
    if(demo){const h=new Date().toISOString();for(const r of M){const s=item(r.no.id);if(s){s.evolution=r.evolution;s.revision=(s.revision||1)+1;s.updatedAt=h;}else A.app.items.push({...ficha(r.no),dex:null,category:'',description:'',evolution:r.evolution,specialRules:'',notes:'',coverArtId:null,status:'draft',revision:1,publishedRevision:null,createdAt:h,updatedAt:h});}await A.demoPersist();}
    else{
      for(const r of M)if(item(r.no.id)?.repository?.sourceOnly)await escondido(r.no.id,()=>{});
      const juntos=M.filter(r=>emDia(item(r.no.id))).map(r=>r.no.id);
      const {error}=await A.app.client.rpc('pokedex_save_evolution_tree',{p_entries:M.map(r=>{const s=item(r.no.id);return s?{id:s.id,existing:true,expectedRevision:s.revision,evolution:r.evolution}:{...ficha(r.no),existing:false,evolution:r.evolution};})});if(error)throw error;
      T.suja=false;for(const id of juntos){const r=await A.app.client.rpc('pokedex_publish',{p_id:id});if(r.error)avisos.push(`${item(id)?.name}: não republicou (${r.error.message})`);}
      await A.loadCatalog();
    }
    T.suja=false;for(const r of novos)if(r.no.novo.arquivo)try{await escondido(r.no.id,async x=>{await A.handleArt(r.no.novo.arquivo,'species');if(!x.model.coverArtId)throw Error('imagem recusada');});}catch(x){avisos.push(`${r.no.nome}: a arte não foi salva. Abra a ficha dele e envie de novo.`);}
    return {avisos,novos:novos.map(r=>r.no.nome)};
  }
  /* ---------- detalhe do catálogo ---------- */
  function renderDrawer(s,form){
    const eu=form?A.visible().find(x=>x.id===s.speciesId):s,alvo=$('#drawer .drawer-content');$('#chainDrawerSection')?.remove();if(!eu||!alvo)return;const L=A.visible().filter(x=>x.status!=='archived');if(!L.some(x=>x.id===eu.id))return;const T=monta(L,eu.id,itens()),so=T.nos.size<2;if(so&&!A.isEditable())return;
    const b=document.createElement('section');b.id='chainDrawerSection';b.className='ev ev-det';b.innerHTML=`<h3 class="subheading">LINHA EVOLUTIVA</h3>${so?'':`<div class="ev-mapa">${ramo(T,raiz(T,eu.id),true)}</div>`}${A.isEditable()?`<button type="button" class="btn btn-primary btn-sm" data-ev-abre="${esc(eu.id)}">${so?'+ Criar evolução':'Editar evoluções'}</button>`:''}`;alvo.append(b);A.hydrateArt(b);depoisPinta();
  }
  function abre(id){A.openEditor(id||null);if(!ed())return;ed().tab='evo';A.renderEditor();}
  function setup(a){A=a;document.addEventListener('click',clica);document.addEventListener('input',digita);document.addEventListener('change',muda);
    document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ev-abre]');if(b){e.preventDefault();abre(b.dataset.evAbre);}});}
  const resumo=e=>{const T=e.evo&&e.evo.atual===e.model.id?e.evo:monta(vivos(),e.model.id,itens()),r=raiz(T,e.model.id),L=[...T.nos.values()].filter(n=>raiz(T,n.id)===r);return {n:L.length,falta:L.some(n=>n.pai&&n.mudou&&falta(n.como)||n.tipo==='novo'&&n.nome==='Novo Pokémon')};};
  /* atributos da pré-evolução, para comparar no gráfico */
  const anterior=e=>{const P=parentes(vivos()),n=e.evo?.nos.get(e.model.id),p=e.evo?n?.pai:P.pai.get(e.model.id);return p&&item(p)||null;};
  root.POKEDEX_EVOLUCAO={setup,tab,abre,antes,depois,renderDrawer,resumo,anterior,pinta,depoisPinta,regras};
})(typeof window!=='undefined'?window:globalThis);
