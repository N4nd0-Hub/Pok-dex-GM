/* =========================================================================
   Pokédex GM — ateliê de Megas
   Uma janela só para criar Mega: escolhe o Pokémon (oficial ou do GM) e já cai
   no editor, com o normal e a Mega lado a lado e um ganho de +100 pronto.
   · Pokémon oficial → Mega independente (tabela pokedex_custom_megas), que
     mora em gm-tools.js: root.POKEDEX_GM_MEGA = {m, salva, publica, tira, apaga}
   · Pokémon do GM  → forma "mega" da espécie, salva por saveDraft/doPublish
     com app.editor.mega = id da forma.
   window.POKEDEX_MEGAS = {setup, abre, cria, criaDe, desenha, sujo}
   ========================================================================= */
((root)=>{
  'use strict';
  const KS=['hp','atk','def','spa','spd','spe'],GK=['atk','def','spa','spd','spe'],soma=s=>KS.reduce((a,k)=>a+(Number(s?.[k])||0),0);
  /* quanto do ganho vai para cada atributo. A = melhor ataque do Pokémon, B = o outro. HP não muda, como nas Megas oficiais */
  const ESTILOS={fis:['Atacante físico',{atk:40,def:20,spd:10,spe:30}],esp:['Atacante especial',{spa:40,def:10,spd:20,spe:30}],vel:['Veloz',{A:35,def:5,spd:5,spe:55}],muro:['Defensivo',{A:15,def:45,spd:40}],bruto:['Bruto',{A:60,def:25,spd:15}],igual:['Equilibrado',{atk:20,def:20,spa:20,spd:20,spe:20}]};
  function ganho(base,estilo,total){
    const w={},A=(Number(base.spa)||0)>(Number(base.atk)||0)?'spa':'atk';for(const [k,v] of Object.entries(ESTILOS[estilo][1]))w[k==='A'?A:k]=(w[k==='A'?A:k]||0)+v;
    const o={};for(const k of KS)o[k]=Number(base[k])||1;const L=Object.keys(w).sort((a,b)=>w[b]-w[a]);let r=total;
    for(const k of L){const v=Math.min(255-o[k],Math.round(total*w[k]/100/5)*5,r);o[k]+=Math.max(0,v);r-=Math.max(0,v);}
    for(let n=0;r>0&&n<400;n++){const k=[...L,...GK][n%(L.length+5)],v=Math.min(5,r,255-o[k]);if(v>0){o[k]+=v;r-=v;}}
    return o;
  }
  const palpite=b=>(Number(b.spa)||0)>(Number(b.atk)||0)?'esp':'fis';
  /* nome livre: Mega Flygon, Mega Flygon Alter, Mega Flygon 2… */
  function nomeLivre(base,usados,slug){const L=[`Mega ${base}`,`Mega ${base} Alter`,...Array.from({length:9},(_,i)=>`Mega ${base} ${i+2}`)];return L.find(n=>!usados.has(slug(n)))||L[0];}
  if(typeof module!=='undefined'&&module.exports){module.exports={ganho,palpite,ESTILOS,nomeLivre,soma};return;}

  let A=null,aba='of',q='',limite=60,etapa='arte',total=100,lista=null;const $=s=>document.querySelector(s),esc=s=>A.esc(String(s??'')),G=()=>root.POKEDEX_GM_MEGA,P=()=>root.POKEDEX_GM_EDITOR.pecas;
  const bases=new Map(),blobs=new Map();
  const titulo=t=>String(t||'').split('-').map(p=>p?p[0].toUpperCase()+p.slice(1):p).join(' '),SPR=id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const oficiais=()=>lista||=Promise.all([fetch('https://pokeapi.co/api/v2/pokemon-species?limit=2000').then(r=>{if(!r.ok)throw Error();return r.json();}),root.POKEDEX_LEITOR.formas()]).then(([d,F])=>[...d.results.map(x=>{const id=Number(/\/(\d+)\/?$/.exec(x.url)[1]);return {id,dex:id,slug:x.name,nome:titulo(x.name)};}),...F.map(f=>({id:f.id,dex:f.dex,slug:f.api,nome:titulo(f.api)}))].sort((a,b)=>a.dex-b.dex||a.id-b.id)).catch(()=>{lista=null;throw Error('Não consegui abrir a lista de Pokémon oficiais. Confira a internet.');});
  function base(id){if(!bases.has(id)){const j=fetch(`https://pokeapi.co/api/v2/pokemon/${id}/`).then(r=>{if(!r.ok)throw Error('A PokéAPI não respondeu. Tente de novo.');return r.json();}).then(p=>{const M={hp:'hp',attack:'atk',defense:'def','special-attack':'spa','special-defense':'spd',speed:'spe'},st={};for(const x of p.stats)if(M[x.stat.name])st[M[x.stat.name]]=x.base_stat;const T=[...p.types].sort((a,b)=>a.slot-b.slot).map(x=>titulo(x.type.name));return {id:p.id,nome:titulo(p.id>10000?p.name:p.species.name),slug:p.id>10000?p.name:p.species.name,type1:T[0]||'Normal',type2:T[1]||'',baseStats:st,arte:p.sprites?.other?.['official-artwork']?.front_default||p.sprites?.front_default||''};});j.catch(()=>bases.delete(id));bases.set(id,j);}return bases.get(id);}

  /* ---------- escolha ---------- */
  const prontas=()=>[...(A.app.customMegas||[]).filter(m=>m.status!=='archived').map(m=>({k:'of',id:m.id,nome:m.name,de:m.parentName,arte:m.artUrl||m.parentSpriteUrl,status:m.status})),...(A.app.forms||[]).filter(f=>/^(mega|primal)$/.test(f.kind)&&f.status!=='archived').map(f=>{const s=A.byId(A.app.items,f.speciesId);return s&&s.status!=='archived'?{k:'meu',id:f.id,sp:s.id,nome:f.name,de:s.name,asset:f.artId,arte:f.artUrl,status:s.status==='published'?f.status:'draft'}:null;}).filter(Boolean)].sort((a,b)=>a.nome.localeCompare(b.nome));
  const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  async function grade(){
    const el=$('#mgGrade');if(!el)return;const n=norm(q),serve=(...t)=>!n||t.some(x=>norm(x).includes(n)),M=prontas(),conta=de=>M.filter(m=>norm(m.de)===norm(de)).length,selo=c=>c?`<em>${c} Mega${c>1?'s':''}</em>`:'';let L=[],mais=0;
    if(aba==='of'){let O;try{if(!lista)el.innerHTML='<p class="ev-vazio">Abrindo a lista…</p>';O=await oficiais();}catch(e){el.innerHTML=`<p class="ev-vazio">${esc(e.message)}</p>`;return;}if(!$('#mgGrade')||aba!=='of')return;const R=O.filter(p=>!n||(/^\d+$/.test(n)?p.dex===Number(n):norm(p.nome).includes(n)));if(n)R.sort((a,b)=>norm(b.nome).startsWith(n)-norm(a.nome).startsWith(n)||a.dex-b.dex||a.id-b.id);mais=R.length-limite;L=R.slice(0,limite).map(p=>`<button type="button" class="it-c mg-c" data-mg="of" data-id="${p.id}"><span><img src="${SPR(p.id)}" alt="" loading="lazy"></span><b>${esc(p.nome)}</b><small>#${p.dex}</small>${selo(conta(p.nome))}</button>`);}
    else if(aba==='meus')L=(A.app.items||[]).filter(s=>s.status!=='archived'&&serve(s.name,s.type1,s.type2||'')).sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<button type="button" class="it-c mg-c grande" data-mg="meu" data-id="${esc(s.id)}"><span>${A.artTag(s)}</span><b>${esc(s.name)}</b><small>${esc([s.type1,s.type2].filter(Boolean).join(' / '))}</small>${selo(conta(s.name))}</button>`);
    else L=M.filter(m=>serve(m.nome,m.de)).map(m=>`<button type="button" class="it-c mg-c grande" data-mg="edita" data-k="${m.k}" data-id="${esc(m.id)}" data-sp="${esc(m.sp||'')}"><span>${m.asset?`<img data-asset="${esc(m.asset)}" alt="">`:m.arte?`<img src="${esc(m.arte)}" alt="" loading="lazy">`:'<i class="ei e5"></i>'}</span><b>${esc(m.nome)}</b><small>${m.k==='of'?'Oficial':'Do GM'}</small>${m.status==='published'?'':'<em class="ras">Rascunho</em>'}</button>`);
    el.innerHTML=(L.join('')||`<p class="ev-vazio">${aba==='prontas'&&!n?'Nenhuma Mega criada ainda.':'Nada com esse nome.'}</p>`)+(mais>0?`<button type="button" class="btn mg-mais" data-mg="mais">Mostrar mais</button>`:'');A.hydrateArt(el);
  }
  function abre(a='of'){if(!A.isEditable())return A.toast('Entre como GM para criar Megas.','warning');if(A.app.editor?.dirty&&!confirm('Há alterações não salvas. Descartar?'))return;A.closeModal(true);if(G())G().m=null;A.closeDrawer();aba=a;q='';limite=60;
    A.modalShell('Criar Mega','Escolha o Pokémon que vai mega evoluir',`<div class="modal-body"><div class="mg-barra"><div class="ed-seg" role="group">${[['of','Oficiais'],['meus','Meus Pokémon'],['prontas','Megas criadas']].map(([k,t])=>`<button type="button" data-mg="aba" data-v="${k}" class="${aba===k?'on':''}" aria-pressed="${aba===k}">${t}</button>`).join('')}</div><input id="mgBusca" type="search" placeholder="Nome ou número" autocomplete="off" aria-label="Buscar Pokémon"></div><div class="it-grade" id="mgGrade"></div></div>`);
    const m=$('#modal');m.dataset.kind='mega-escolha';m.classList.add('ed-jan','larga');grade();if(root.innerWidth>780)$('#mgBusca').focus();}

  /* ---------- a Mega aberta ---------- */
  /* junta os dois tipos de Mega num jeito só de ler e escrever */
  function atual(){
    const e=A.app.editor;if(e?.mega){const i=e.forms.findIndex(f=>f.id===e.mega),f=e.forms[i];return f&&{k:'meu',m:f,i,b:{nome:e.model.name,type1:e.model.type1,type2:e.model.type2,baseStats:e.model.baseStats,asset:e.model.coverArtId},sujo:e.dirty,novo:!e.originalForms.some(x=>x.id===f.id),publicada:!!e.original&&e.originalForms.some(x=>x.id===f.id&&x.status==='published')&&e.original.status==='published'};}
    const m=G()?.m;return m?{k:'of',m,b:m.base||{nome:m.parentName,type1:m.type1,type2:m.type2,baseStats:null,arte:m.parentSpriteUrl},sujo:!!m.sujo,novo:!(A.app.customMegas||[]).some(x=>x.id===m.id),publicada:m.status==='published'}:null;
  }
  const sujo=()=>!!G()?.m?.sujo;
  function suja(){const x=atual();if(!x)return;if(x.k==='of'){x.m.sujo=true;lado();}else A.editorDirty();}
  async function criaDe(id){/* oficial */
    let b;const c=document.querySelector(`.mg-c[data-id="${id}"]`);c?.classList.add('indo');try{b=await base(id);}catch(e){c?.classList.remove('indo');return A.toast(e.message,'error');}
    const usados=new Set([...(A.app.customMegas||[]).flatMap(m=>[m.slug,A.slug(m.name)]),...(A.app.forms||[]).flatMap(f=>[f.slug,A.slug(f.name)])]),nome=nomeLivre(b.nome,usados,A.slug);total=100;etapa='arte';
    G().m={id:crypto.randomUUID(),parentPokeapiId:b.id,parentName:b.nome,parentSlug:b.slug,parentSpriteUrl:b.arte,name:nome,slug:slugDe(nome),category:'Mega Evolution',type1:b.type1,type2:b.type2,baseStats:ganho(b.baseStats,palpite(b.baseStats),100),abilities:[{name:'',text:''}],specialRules:'',notes:'',artPath:'',artUrl:'',status:'draft',revision:1,newFile:null,base:b,sujo:true};desenha();
  }
  function slugDe(n){const s=A.slug(n).replace(/^mega-/,''),L=new Set((A.app.customMegas||[]).filter(m=>m.id!==G()?.m?.id).map(m=>m.slug));let c=`mega-${s}-hh`,i=2;while(L.has(c))c=`mega-${s}-hh-${i++}`;return c;}
  function abreForma(sp,id){const e=A.montaEditor(sp);if(!e)return;e.oculto=true;A.closeModal(true);A.closeDrawer();if(G())G().m=null;A.app.editor=e;etapa='arte';total=100;
    if(id)e.mega=id;else{const f=A.newForm(e),b=e.model.baseStats;f.name=nomeLivre(e.model.name,new Set(e.forms.map(x=>A.slug(x.name))),A.slug);f.slug=A.slug(f.name);f.kind='mega';f.abilities=[{name:'',text:''}];f.baseStats=ganho(b,palpite(b),100);f.status='published';e.forms.push(f);e.mega=f.id;e.dirty=true;}
    desenha();}
  async function editaOficial(){const m=G().m;if(!m)return;if(!m.base){try{m.base=await base(m.parentPokeapiId);}catch(e){}if(G().m!==m)return;}
    if(m.artPath&&!m.artUrl&&!blobs.has(m.id)&&A.app.client){try{const r=await A.app.client.storage.from('pokedex-drafts').createSignedUrl(m.artPath,3600);if(r.data?.signedUrl)blobs.set(m.id,r.data.signedUrl);}catch(e){}}if(G().m===m)pinta();}

  const PASSOS=[['arte','Arte e nome',0],['tipos','Tipos',5],['stats','Atributos',1],['ability','Ability',2],['extra','Extras',6]];
  const arteDe=x=>x.k==='of'?blobs.get(x.m.id)||x.m.artUrl||'':'',tem=x=>x.k==='of'?!!arteDe(x):!!x.m.artId;
  function estado(x,k){const m=x.m,a=m.abilities?.[0],d=x.b.baseStats?soma(m.baseStats)-soma(x.b.baseStats):0;return k==='arte'?!m.name.trim()?['Falta o nome',1]:tem(x)?['Pronta']:['Sem arte ainda',1]:k==='tipos'?[[m.type1,m.type2].filter(Boolean).join(' / ')]:k==='stats'?[x.b.baseStats?`${d>=0?'+':'−'}${Math.abs(d)} · BST ${soma(m.baseStats)}`:'BST '+soma(m.baseStats)]:k==='ability'?a?.name?.trim()?a.text?.trim()?[a.name]:['Falta o efeito',1]:['Falta criar',1]:[m.specialRules?.trim()?'Escritas':'Opcional'];}
  const pil=(a,b)=>[a,b].filter(Boolean).map(t=>`<span class="type ${esc(t.toLowerCase())}">${esc(t)}</span>`).join('');
  const etapasHTML=x=>PASSOS.map(([k,n,i])=>{const [t,f]=estado(x,k);return `<button type="button" class="ed-et${etapa===k?' on':''}${f?' falta':''}" data-mg="etapa" data-v="${k}"><i class="ei e${i}"></i><span><b>${n}</b><small>${esc(t)}</small></span></button>`;}).join('');
  const resumo=x=>`<b class="ed-nome">${esc(x.m.name||'Nova Mega')}</b><div class="types">${pil(x.m.type1,x.m.type2)}</div>${x.b.baseStats?`<p class="mg-bst">BST ${soma(x.b.baseStats)} <i>→</i> <b>${soma(x.m.baseStats)}</b></p>`:''}`;
  const imgBase=x=>x.b.asset?`<img data-asset="${esc(x.b.asset)}" alt="">`:x.b.arte?`<img src="${esc(x.b.arte)}" alt="">`:'<i class="ei e20"></i>',imgMega=x=>x.k==='meu'?(x.m.artId?`<img data-asset="${esc(x.m.artId)}" alt="">`:''):arteDe(x)?`<img src="${esc(arteDe(x))}" alt="">`:'';
  const carta=x=>`<div class="ed-carta mg-carta t-${esc(String(x.m.type1).toLowerCase())}"><div class="mg-duo"><span>${imgBase(x)}</span><span class="mega">${imgMega(x)||'<b>?</b>'}</span></div><div class="ed-resumo">${resumo(x)}</div></div>`;
  function barras(x){const st=x.m.baseStats,b=x.b.baseStats;return `<div class="ed-sts">${KS.map(k=>{const v=Number(st[k])||0,n=Number(b?.[k])||0,d=v-n;return `<div class="ed-st mg-st s-${k}" data-k="${k}" style="--v:${Math.min(100,v/2.55)}%;--b:${Math.min(100,n/2.55)}%"><label>${P().ROT[k]}</label><span class="mg-tr"><input type="range" min="1" max="${Math.max(255,v)}" data-mg-st="${k}" value="${v}" aria-label="${P().ROT[k]}">${b?'<i></i>':''}</span><input type="number" min="1" max="999" inputmode="numeric" data-mg-st="${k}" value="${v}" aria-label="${P().ROT[k]}, valor"><em class="${d>0?'mais':d<0?'menos':''}">${dif(d)}</em></div>`;}).join('')}</div>`;}
  const dif=d=>d>0?'+'+d:d<0?'−'+Math.abs(d):'=';
  function placar(x){if(!x.b.baseStats)return `BST ${soma(x.m.baseStats)}`;const d=soma(x.m.baseStats)-soma(x.b.baseStats);return `<b>${d>=0?'+':'−'}${Math.abs(d)}</b><span>${d===100?'igual às Megas oficiais':d>100?`${d-100} acima das Megas oficiais (+100)`:`${100-d} abaixo das Megas oficiais (+100)`}</span>`;}
  const prox=()=>{const i=PASSOS.findIndex(p=>p[0]===etapa);return i<PASSOS.length-1?`<button type="button" class="btn px-ouro mg-prox" data-mg="etapa" data-v="${PASSOS[i+1][0]}">Próximo: ${PASSOS[i+1][1]}</button>`:'';};
  const T={
    arte(x){const n=x.b.nome,S=[`Mega ${n}`,`Mega ${n} X`,`Mega ${n} Y`,`Mega ${n} Z`,`Mega ${n} Alter`],im=imgMega(x);return `<section class="ed-bloco"><h3>Arte da Mega</h3><div class="mg-antes"><figure><div>${imgBase(x)}</div><figcaption>${esc(n)}</figcaption></figure><i class="ei e8" aria-hidden="true"></i><label class="mg-zona${im?' tem':''}">${im||'<i class="ei e5"></i>'}<strong>${im?'Trocar arte':'Enviar arte da Mega'}</strong>${im?'':'<small>Toque ou arraste. PNG, JPEG ou WebP</small>'}<input type="file" accept="image/png,image/jpeg,image/webp" data-mg-arq></label></div></section>
      <section class="ed-bloco"><h3>Nome</h3><input class="ed-gr" id="mgNome" value="${esc(x.m.name)}" maxlength="120" aria-label="Nome da Mega" autocomplete="off"><div class="ev-chips mg-nomes">${S.map(s=>`<button type="button" data-mg="nome" data-v="${esc(s)}" class="${s===x.m.name?'on':''}">${esc(s)}</button>`).join('')}</div></section>`;},
    tipos(x){const ig=x.m.type1===x.b.type1&&(x.m.type2||'')===(x.b.type2||'');return `<section class="ed-bloco"><h3>Tipos da Mega <small>um ou dois</small></h3>${P().tipos(x.m.type1,x.m.type2,'data-mg="tipo"')}${P().fraquezas(x.m.type1,x.m.type2)}</section><section class="ed-bloco mg-comp"><h3>${esc(x.b.nome)} normal</h3><div class="mg-lin">${pil(x.b.type1,x.b.type2)}${ig?'':'<button type="button" class="btn btn-sm" data-mg="tiposBase">Usar os mesmos tipos</button>'}</div>${P().fraquezas(x.b.type1,x.b.type2)}</section>`;},
    stats(x){return `<section class="ed-bloco">${barras(x)}<div class="mg-placar" id="mgPlacar">${placar(x)}</div></section>${x.b.baseStats?`<section class="ed-bloco"><h3>Dividir os pontos por estilo</h3><div class="ed-alvo mg-ganho"><label for="mgTotal">Ganho</label><input id="mgTotal" type="range" min="0" max="250" step="5" value="${total}"><b id="mgTotalN">+${total}</b></div><div class="ed-perfis mg-perfis">${Object.entries(ESTILOS).map(([k,[n]])=>{const g=ganho(x.b.baseStats,k,100);return `<button type="button" data-mg="estilo" data-v="${k}"><span aria-hidden="true">${GK.map(s=>`<i class="s-${s}" style="height:${4+Math.round((g[s]-x.b.baseStats[s])*.62)}px"></i>`).join('')}</span><b>${n}</b></button>`;}).join('')}</div><p class="ev-rot">O HP fica igual ao normal, como nas Megas oficiais. Para mudar, use a barra.</p></section>`:'<p class="ev-vazio">Sem internet para comparar com o Pokémon normal.</p>'}`;},
    ability(x){if(!x.m.abilities?.length)x.m.abilities=[{name:'',text:''}];const a=x.m.abilities[0],n=x.k==='of'?'data-mega-ability="name"':`data-form-ability-index="0" data-form-index="${x.i}" data-subfield="name"`,t=x.k==='of'?'data-mega-ability="text"':`data-form-ability-index="0" data-form-index="${x.i}" data-subfield="text"`;
      return `<section class="ed-bloco"><h3>Ability da Mega</h3><button type="button" class="btn btn-sm mb" ${x.k==='of'?'data-action="toolMegaPickAbility"':`data-action="toolFormPickAbility" data-index="${x.i}"`}>Escolher da Biblioteca</button><div class="field-grid"><div class="field"><label>Nome em inglês</label><input ${n} value="${esc(a.name)}" maxlength="80"></div><div class="field full"><label>Efeito em português</label><textarea ${t}>${esc(a.text)}</textarea></div></div></section>`;},
    extra(x){return `<section class="ed-bloco"><h3>Regras especiais</h3><label class="field full"><span class="ed-rot">Os jogadores veem</span><textarea data-mg-c="specialRules">${esc(x.m.specialRules||'')}</textarea></label></section>${x.k==='of'?`<section class="ed-bloco"><h3>Notas do Mestre</h3><label class="field full"><span class="ed-rot">Só você vê</span><textarea data-mg-c="notes">${esc(x.m.notes||'')}</textarea></label></section>`:''}<details class="ed-mais"><summary>Avançado</summary><label class="field"><span class="ed-rot">Endereço (slug)</span><input data-mg-c="slug" value="${esc(x.m.slug)}"></label></details>
      ${x.novo?'':`<section class="ed-bloco mg-fim"><h3>Tirar do ar</h3><div class="mg-lin">${x.k==='of'?`${x.publicada?`<button type="button" class="btn" data-action="toolMegaUnpublish" data-id="${esc(x.m.id)}">Despublicar</button>`:''}<button type="button" class="btn btn-danger" data-action="toolMegaDelete" data-id="${esc(x.m.id)}">Excluir</button>`:`<button type="button" class="btn" data-mg="ficha">Abrir a ficha de ${esc(x.b.nome)}</button>`}</div></section>`}`;}
  };
  let quadro=0;function lado(){cancelAnimationFrame(quadro);quadro=requestAnimationFrame(()=>{const x=atual(),n=$('#mgEtapas');if(!x||!n)return;n.innerHTML=etapasHTML(x);const r=$('.mg-carta .ed-resumo');if(r)r.innerHTML=resumo(x);const h=$('#modal .modal-head h2');if(h)h.textContent=x.m.name||'Nova Mega';ind(x);});}
  const ind=x=>{const d=$('#saveIndicator');if(d){d.textContent=x.sujo?'● Falta salvar':'✓ Tudo salvo';d.className=x.sujo?'form-warning':'file-note';}};
  function pinta(){const x=atual(),c=$('#megaCorpo');if(!x||!c)return;const y=c.scrollTop;c.innerHTML=T[etapa](x)+prox();c.scrollTop=y;$('#mgCarta').innerHTML=carta(x);$('#mgEtapas').innerHTML=etapasHTML(x);ind(x);A.hydrateArt($('#modal'));if(etapa==='ability')G().injeta(c);}
  function desenha(){const x=atual();if(!x)return;A.modalShell(x.m.name||'Nova Mega',`Mega de ${x.b.nome}${x.publicada?' · publicada':x.novo?' · ainda não salva':' · rascunho'}`,`<div class="ed mg"><aside class="ed-lado"><div id="mgCarta"></div><nav class="ed-etapas" id="mgEtapas" aria-label="Etapas"></nav></aside><div class="modal-body" id="megaCorpo"></div></div>`,
      `<span id="saveIndicator"></span><div class="ed-fim"><button type="button" class="btn btn-outline" data-sim-abre="${x.k==='of'?'mg:':'ed:'+x.i}"><i class="nv sim mini" aria-hidden="true"></i>Testar</button><button type="button" class="btn btn-outline" data-mg="salva">Salvar rascunho</button><button type="button" class="btn btn-primary" data-mg="publica">Salvar e publicar</button></div>`);
    const m=$('#modal');m.dataset.kind='mega';m.classList.add('ed-jan','larga');pinta();if(x.k==='of'&&(!x.m.base||x.m.artPath&&!x.m.artUrl))editaOficial();}

  /* ---------- salvar ---------- */
  function confere(x){if(!x.m.name.trim())throw etapa='arte',Error('Dê um nome para a Mega.');const a=x.m.abilities?.[0];if(a?.text?.trim()&&!a.name?.trim())throw etapa='ability',Error('A Ability está sem nome.');if(x.k==='of'&&!A.slug(x.m.slug||''))x.m.slug=slugDe(x.m.name);}
  async function salva(b,pub){const x=atual();if(!x)return;try{confere(x);}catch(e){pinta();return A.toast(e.message,'warning');}
    if(pub){const f=[!tem(x)&&'a arte',!x.m.abilities?.[0]?.name?.trim()&&'a Ability'].filter(Boolean);if(f.length&&!confirm(`Falta ${f.join(' e ')}. Publicar mesmo assim?`))return;
      const o=x.k==='meu'&&A.app.editor.original;if(x.k==='meu'&&(!o||o.status!=='published'||o.revision!==o.publishedRevision)&&!confirm(`${x.b.nome} ${o?.status==='published'?'tem mudanças ainda não publicadas':'ainda não foi publicado'}. Publicar a Mega publica ele junto. Continuar?`))return;}
    const B=[...document.querySelectorAll('.ed-fim button')];B.forEach(q=>q.disabled=true);const info={nome:x.m.name,de:x.b.nome,id:x.m.id,k:x.k,arte:imgMega(x)||imgBase(x)};let ok=false;
    try{if(x.k==='of'){if(pub)ok=await G().publica();else{const bs=x.m.base,arq=x.m.newFile&&blobs.get(x.m.id);await G().salva(false);G().m.base=bs;if(arq)blobs.set(G().m.id,arq);desenha();A.toast('Mega salva como rascunho.','success');}}
      else if(pub){await A.doPublish();ok=!A.app.editor;}else{await A.saveDraft(false);desenha();A.toast('Mega salva como rascunho.','success');}
    }catch(e){A.toast('Não salvou: '+(e.message||e),'error');}finally{B.forEach(q=>q.disabled=false);}
    if(ok)pronta(info);}
  function pronta(i){A.modalShell('Mega publicada',`${i.nome} já aparece nas Megas de ${i.de} na Ficha`,`<div class="modal-body mg-pronta"><div>${i.arte}</div><h3>${esc(i.nome)}</h3><div class="mg-lin"><button type="button" class="btn btn-primary" data-sim-abre="${i.k==='of'?'me':'fo'}:${esc(i.id)}"><i class="nv sim mini" aria-hidden="true"></i>Testar em batalha</button><button type="button" class="btn" data-mega-abre="">Criar outra Mega</button><button type="button" class="btn" data-action="closeModal">Fechar</button></div></div>`);$('#modal').dataset.kind='mega-pronta';A.hydrateArt($('#modal'));}

  /* ---------- toques ---------- */
  async function arquivo(f){const x=atual();if(!f||!x)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size<1||f.size>10485760)return A.toast('Use PNG, JPEG ou WebP de até 10 MB.','error');if(x.k==='meu'){await A.handleArt(f,'form',x.i);pinta();return;}const v=blobs.get(x.m.id);if(/^blob:/.test(v||''))URL.revokeObjectURL(v);blobs.set(x.m.id,URL.createObjectURL(f));x.m.newFile=f;suja();pinta();}
  function nome(x,n){x.m.name=n;if(x.k==='of'){if(x.novo&&!x.m.slugEdited)x.m.slug=slugDe(n);}else if(x.novo)x.m.slug=A.slug(n);}
  function clica(ev){const ab=ev.target.closest?.('[data-mega-abre]');if(ab){ev.preventDefault();return abre();}const de=ev.target.closest?.('[data-mega-de]');if(de){ev.preventDefault();if(!A.isEditable())return;return abreForma(de.dataset.megaDe);}
    const b=ev.target.closest?.('[data-mg]');if(!b||!b.closest('#modal'))return;ev.preventDefault();const k=b.dataset.mg,v=b.dataset.v,id=b.dataset.id;
    if(k==='aba'){aba=v;limite=60;document.querySelectorAll('[data-mg=aba]').forEach(t=>{const o=t.dataset.v===v;t.classList.toggle('on',o);t.setAttribute('aria-pressed',o);});grade();return;}
    if(k==='mais'){limite+=90;grade();return;}if(k==='of')return criaDe(Number(id));if(k==='meu')return abreForma(id);
    if(k==='edita'){if(b.dataset.k==='meu')return abreForma(b.dataset.sp,id);const m=A.app.customMegas.find(x=>x.id===id);if(m){etapa='arte';total=100;G().abre(m);}return;}
    const x=atual();if(!x)return;
    if(k==='etapa'){etapa=v;pinta();$('#megaCorpo').scrollTop=0;const e=$('.ed.mg');if(root.innerWidth<=780){$('#mgEtapas').scrollIntoView({block:'start'});}const on=$('.ed-et.on');if(on&&on.parentElement.scrollWidth>on.parentElement.clientWidth)on.parentElement.scrollLeft=on.offsetLeft-60;return;}
    if(k==='salva'||k==='publica')return salva(b,k==='publica');
    if(k==='ficha'){const e=A.app.editor;if(e.dirty&&!confirm('Há alterações não salvas na Mega. Descartar?'))return;e.dirty=false;A.openEditor(e.model.id);A.app.editor.tab='forms';A.renderEditor();return;}
    if(k==='nome')nome(x,v);else if(k==='tipo')P().trocaTipo(x.m,v);else if(k==='tiposBase'){x.m.type1=x.b.type1;x.m.type2=x.b.type2||'';}else if(k==='estilo')x.m.baseStats={...ganho(x.b.baseStats,v,total)};else return;
    suja();pinta();document.querySelector(`#megaCorpo [data-mg="${k}"]${v?`[data-v="${CSS.escape(v)}"]`:''}`)?.focus({preventScroll:true});}
  function digita(ev){const t=ev.target;if(t.id==='mgBusca'){q=t.value;limite=60;grade();return;}if(!t.closest?.('#megaCorpo'))return;const x=atual();if(!x)return;
    if(t.id==='mgNome'){nome(x,t.value);document.querySelectorAll('.mg-nomes button').forEach(b=>b.classList.toggle('on',b.dataset.v===t.value));return suja();}
    if(t.id==='mgTotal'){total=Number(t.value);$('#mgTotalN').textContent='+'+total;return;}
    if(t.dataset.mgSt){const k=t.dataset.mgSt,v=Math.max(1,Math.min(999,Math.trunc(Number(t.value)||1))),l=t.closest('.mg-st');x.m.baseStats[k]=v;l.style.setProperty('--v',Math.min(100,v/2.55)+'%');for(const i of l.querySelectorAll('input'))if(i!==t){if(i.type==='range'&&v>i.max)i.max=v;i.value=v;}if(x.b.baseStats){const d=v-x.b.baseStats[k],e=l.querySelector('em');e.textContent=dif(d);e.className=d>0?'mais':d<0?'menos':'';}$('#mgPlacar').innerHTML=placar(x);return suja();}
    if(t.dataset.mgC){x.m[t.dataset.mgC]=t.value;if(t.dataset.mgC==='slug')x.m.slugEdited=true;return suja();}
    if(t.dataset.formAbilityIndex!=null&&x.k==='meu'){x.m.abilities[0]||=({name:'',text:''});x.m.abilities[0][t.dataset.subfield]=t.value;return suja();}
    if(t.dataset.megaAbility)suja();}
  function setup(a){A=a;document.addEventListener('click',clica);document.addEventListener('input',digita);document.addEventListener('change',e=>{if(e.target.matches?.('[data-mg-arq]'))arquivo(e.target.files?.[0]);});
    document.addEventListener('dragover',e=>{const z=e.target.closest?.('.mg-zona');if(z){e.preventDefault();z.classList.add('dragover');}});document.addEventListener('dragleave',e=>e.target.closest?.('.mg-zona')?.classList.remove('dragover'));document.addEventListener('drop',e=>{const z=e.target.closest?.('.mg-zona');if(z){e.preventDefault();z.classList.remove('dragover');arquivo(e.dataTransfer?.files?.[0]);}});}
  root.POKEDEX_MEGAS={setup,abre,criaDe,abreForma,desenha,pinta,mudou:lado,sujo,get arte(){return blobs;}};
})(typeof window!=='undefined'?window:globalThis);
