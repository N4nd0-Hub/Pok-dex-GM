/* Pokédex GM V5.0 — Linhas evolutivas, 2–8 estágios.
   Não há acesso a segredos: a escrita usa sessão GM + RPC security invoker/RLS.
   Uma espécie continua sendo um registro; o vínculo é salvo em evolution (JSONB).
   Publicar é sempre uma ação explícita e separada do salvamento em rascunho. */
window.POKEDEX_EVOLUTION_SETUP = function (api) {
  'use strict';
  const {app, isEditable, modalShell, closeModal, closeDrawer, openEditor,
    toast, slug, esc, byId, visible, artTag, hydrateArt, render, demoPersist,
    loadCatalog, saveDraft, handleArt} = api;
  const TYPES = ['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground',
    'Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
  const STATS = [['hp','HP'],['atk','Attack'],['def','Defense'],['spa','Sp.Atk'],['spd','Sp.Def'],['spe','Speed']];
  const STAT_DEFAULT = {hp:50,atk:50,def:50,spa:50,spd:50,spe:50};
  const ACTIONS = new Set(['chainScale','chainPool','chainPoolClear','chainWizard','chainFromDetail','chainFromEditor','chainAdd',
    'chainRemove','chainUp','chainDown','chainSave','chainEditStage','chainSplit','chainSplitSave',
    'chainAbilityAdd','chainAbilityRemove','chainArtClear']);
  const ART_TYPES={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const clone = x => JSON.parse(JSON.stringify(x));
  const clean = val => String(val ?? '').trim();
  const safe = value => esc(String(value ?? ''));
  let wizard = null;

  function newStage(prev=null) {
    const base={id:crypto.randomUUID(),mode:'new',name:'',slug:'',slugEdited:false,
      dex:'',classification:'fakemon',category:'',description:'',type1:'Normal',type2:'',
      baseStats:clone(STAT_DEFAULT),requirements:'',level:'',inherit:true,
      abilities:[],abilityTouched:false,artFile:null,artUrl:''};
    if(!prev)return base;
    // Herda tipagem, classe e uma distribuição de stats um pouco mais forte da etapa anterior.
    const prevStats=prev.baseStats||STAT_DEFAULT;
    const prevBst=STATS.reduce((sum,[k])=>sum+(Number(prevStats[k])||0),0)||300;
    const target=Math.min(720,Math.round(prevBst*(prevBst<350?1.38:1.3)/5)*5);
    const prevDex=Number(prev.dex)||0;
    return {...base,classification:prev.classification||'fakemon',type1:prev.type1||'Normal',type2:prev.type2||'',
      baseStats:scaleStats(prevStats,target),dex:prevDex?String(prevDex+1):'',
      level:levelNumber(prev.level)?String(Math.min(100,Number(levelNumber(prev.level))+16)):'16'};
  }
  function scaleStats(stats,target){
    const bst=STATS.reduce((sum,[k])=>sum+(Number(stats?.[k])||0),0);
    if(!bst)return clone(STAT_DEFAULT);
    const out={};let total=0;
    for(const [k] of STATS){out[k]=Math.max(1,Math.min(255,Math.round((Number(stats[k])||0)*target/bst)));total+=out[k];}
    // corrige arredondamento no maior atributo
    const top=STATS.map(([k])=>k).sort((a,b)=>out[b]-out[a])[0];
    out[top]=Math.max(1,Math.min(255,out[top]+(target-total)));
    return out;
  }
  // Aceita "20", "Lv 20", "Lv. 20", "Nível 20"… e devolve só o número.
  function levelNumber(v){const m=String(v??'').match(/\d{1,3}/);return m?String(Number(m[0])):'';}
  /* Abilities de uma etapa nova: enquanto o GM não mexer, seguem as da etapa
     anterior; depois de editadas, ficam como ele deixou. */
  function prevAbilities(i){
    const p=wizard.rows[i-1];if(!p)return [];
    const list=p.mode==='existing'?(byId(app.items,p.id)?.abilities||[]):stageAbilities(i-1);
    return list.filter(a=>clean(a?.name)).map(a=>({name:clean(a.name),text:String(a.text||'')}));
  }
  function stageAbilities(i){
    const r=wizard?.rows[i];if(!r||r.mode!=='new')return [];
    if(!Array.isArray(r.abilities))r.abilities=[];
    if(!r.abilityTouched&&i>0)r.abilities=prevAbilities(i);
    return r.abilities;
  }
  function libraryAbility(name){
    const lib=window.POKEDEX_SYSTEM_LIBRARY,norm=lib?.normalize||(x=>String(x||'').toLowerCase().trim());
    return (lib?.data?.abilities||[]).find(a=>norm(a.name)===norm(name))||null;
  }
  function existingStage(s) {
    return {id:s.id,mode:'existing',name:s.name,slug:s.slug,expectedRevision:s.revision,
      requirements:clean(s.evolution?.requirements),level:levelNumber(s.evolution?.level),
      classification:s.classification,type1:s.type1,type2:s.type2||'',
      baseStats:clone(s.baseStats),dex:s.dex||'',category:s.category||'',description:s.description||''};
  }
  function gmItems() {return (app.items||[]).filter(s=>s.status!=='archived');}
  function chainMembers(chainId) {
    return gmItems().filter(s=>s.evolution?.chainId===chainId)
      .sort((a,b)=>(Number(a.evolution.stage)||0)-(Number(b.evolution.stage)||0));
  }
  /* Pokémon antigos (ou vindos dos arquivos do Git) guardam a linha só como
     texto: "previous"/"next" com nome, slug ou ID. Remonta a linha para não
     desligar os estágios anteriores ao criar uma evolução nova. */
  function findRef(ref){
    const k=clean(ref).toLowerCase();if(!k)return null;
    return gmItems().find(x=>x.id===ref||String(x.slug||'').toLowerCase()===k||String(x.name||'').toLowerCase()===k)||null;
  }
  function legacyLine(s){
    const line=[s],seen=new Set([s.id]);
    let cur=s;
    while(line.length<8){
      const e=cur.evolution||{};
      const prev=(e.previousId&&byId(app.items,e.previousId))||findRef(e.previous);
      if(!prev||seen.has(prev.id)||prev.evolution?.chainId)break;
      line.unshift(prev);seen.add(prev.id);cur=prev;
    }
    cur=s;
    while(line.length<8){
      const e=cur.evolution||{};
      const next=(Array.isArray(e.nextIds)&&e.nextIds[0]&&byId(app.items,e.nextIds[0]))||findRef(e.next);
      if(!next||seen.has(next.id)||next.evolution?.chainId)break;
      line.push(next);seen.add(next.id);cur=next;
    }
    return line;
  }
  function stageFromCurrent(s) {
    const cid=s.evolution?.chainId;
    const connected=cid?chainMembers(cid):legacyLine(s);
    const rows=connected.map(existingStage);
    // Abre já com uma evolução nova depois da última etapa da linha.
    if(rows.length<8)rows.push(newStage(rows[rows.length-1]));
    return {chainId:cid||crypto.randomUUID(),rows,dirty:false,saving:false,publish:false,
      sourceName:s.name,focus:rows.length-1};
  }
  function addButtons() {
    for (const [selector,label] of [
      ['.hero-buttons','⤳ Criar linha evolutiva'],
      ['.section-actions','⤳ Nova linha evolutiva']
    ]) {
      const target=document.querySelector(selector);
      if (target && !target.querySelector('[data-action="chainWizard"]'))
        target.insertAdjacentHTML('beforeend',
          `<button class="btn btn-outline gm-only" data-action="chainWizard">${label}</button>`);
    }
  }
  function openWizard(speciesId=null) {
    if (!isEditable()) return toast('Entre como GM e conecte-se ao banco para criar linhas evolutivas.','warning');
    if (app.editor?.dirty && !confirm('Você tem alterações não salvas. Descartar para criar a linha evolutiva?')) return;
    const selected=speciesId?byId(app.items,speciesId):null;
    if (speciesId&&!selected) return toast('Pokémon não encontrado. Atualize a Pokédex.','error');
    wizard=selected?stageFromCurrent(selected):
      {chainId:crypto.randomUUID(),rows:[newStage(),newStage(),newStage()],dirty:false,saving:false,publish:false};
    if (!wizard) return;
    closeModal(true);closeDrawer();
    wizard.title=selected?`Nova evolução de ${selected.name}`:'Criar linha evolutiva';
    wizard.subtitle=selected?'A etapa nova já está no fim da linha: preencha nome, tipos e stats e salve.':'Cadastre até 8 estágios de uma vez ou aproveite Pokémon que já estão no banco.';
    shellWizard();
  }
  function shellWizard(){
    const footer=`<span class="chain-foot-help">As espécies serão ligadas pelo ID. O banco não publica rascunhos.</span>
      <button class="btn btn-primary" data-action="chainSave" id="chainSaveButton">Salvar linha evolutiva</button>`;
    modalShell(wizard.title,wizard.subtitle,
      '<div class="modal-body chain-body" id="chainBody"></div>',footer);
    document.getElementById('modal').dataset.kind='chain-wizard';
    document.getElementById('modal').classList.add('chain-modal');
    drawWizard();
    if(wizard.focus!=null)requestAnimationFrame(()=>{
      const el=document.querySelector(`[data-chain-stage="${wizard.focus}"]`);
      if(el){el.classList.add('chain-focus');el.scrollIntoView({block:'start',behavior:'smooth'});
        el.querySelector('[data-chain-field="name"]')?.focus({preventScroll:true});}
    });
  }
  const typeOptions=(selected,allowEmpty=false)=>(allowEmpty?'<option value="">Nenhum</option>':'')+
    TYPES.map(t=>`<option value="${t}" ${t===selected?'selected':''}>${t}</option>`).join('');
  const classOptions=(selected)=>[['fakemon','Fakemon'],['rework','Rework'],['official','Oficial']]
    .map(([v,t])=>`<option value="${v}" ${v===selected?'selected':''}>${t}</option>`).join('');
  function stageTitle(r,i) {return r.name||`Novo Pokémon ${i+1}`;}
  function preview() {
    const target=document.getElementById('chainPreviewBar');
    if(!target||!wizard)return;
    target.innerHTML=wizard.rows.map((r,i)=>`${i?'<span class="chain-preview-arrow">→</span>':''}
      <span class="chain-preview-pill"><b>${safe(stageTitle(r,i))}</b><small>${r.mode==='existing'?'Já cadastrado':'Novo'}
      ${i?`· ${safe(r.requirements||r.level&&'Nível '+r.level||'Método a definir')}`:''}</small></span>`).join('');
  }
  function drawWizard(){
    if(!wizard)return;
    const target=document.getElementById('chainBody');if(!target)return;
    target.innerHTML=`<div class="chain-info">
        <strong>⤳ Uma linha evolutiva, vários Pokémon.</strong>
        Você pode combinar espécies existentes com Fakemon novos. Clique em <b>Salvar linha</b> para
        cadastrar e vincular todos os estágios em uma operação. Cada etapa nova pode ter sua própria arte e Abilities personalizadas. Ela já começa com os tipos, as Abilities e os Moves da anterior, e o BST alvo escala os stats na mesma proporção.
      </div>
      <div class="chain-preview" id="chainPreviewBar" aria-label="Prévia da linha evolutiva"></div>
      ${window.POKEDEX_MOVE_PROFILES?`<div class="chain-pool"><div><b>✨ Move pool da linha ${wizard.pool?`· ${wizard.pool.moves.length} golpes (${safe(wizard.pool.profileLabel)})`:''}</b>
        <small>${wizard.pool?'Será adicionado a todos os estágios novos ao salvar.':'Escolha um perfil (Atacante Especial, Tanque…) e os golpes vão para todos os estágios novos.'}</small></div>
        <span>${wizard.pool?'<button class="btn btn-outline btn-sm" data-action="chainPoolClear">Remover</button> ':''}<button class="btn btn-primary btn-sm" data-action="chainPool">${wizard.pool?'Gerar de novo':'Gerar move pool'}</button></span></div>`:''}
      <datalist id="chainAbilityNames">${(window.POKEDEX_SYSTEM_LIBRARY?.data?.abilities||[]).map(a=>`<option value="${safe(a.name)}"></option>`).join('')}</datalist>
      ${wizard.rows.map(drawStage).join('')}
      <div class="chain-toolbar"><button class="btn btn-outline" data-action="chainAdd" ${wizard.rows.length>=8?'disabled':''}>＋ Adicionar evolução</button>
        <span>${wizard.rows.length}/8 estágios</span></div>
      <label class="chain-publish-choice"><input type="checkbox" id="chainPublishAll" ${wizard.publish?'checked':''}>
        <span><b>Publicar todos após salvar</b><small>Opcional. Antes de marcar, preencha os Base Stats corretos. Confira a arte e as Abilities de cada etapa; Moves e detalhes podem ser completados depois no editor.</small></span>
      </label>
      <p class="chain-footnote">O cadastro não muda fichas de jogadores existentes. Etapas em rascunho só ficam visíveis para o GM. Linhas ramificadas, como Eevee, devem ser configuradas separadamente.</p>`;
    preview();
  }
  function drawStage(r,i){
    const existing=r.mode==='existing';
    const options=gmItems().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>
      `<option value="${safe(s.id)}" ${s.id===r.id?'selected':''}>${safe(s.name)} · ${safe(s.slug)}${s.evolution?.chainId?' · vinculado':''}</option>`).join('');
    const stats=STATS.map(([k,label])=>
      `<label class="chain-stat"><span>${label}</span><input type="number" min="1" max="999" inputmode="numeric" data-chain-index="${i}" data-chain-stat="${k}" value="${Number(r.baseStats?.[k]??50)}" ${existing?'disabled':''}></label>`).join('');
    const bst=STATS.reduce((sum,[k])=>sum+(Number(r.baseStats?.[k])||0),0);
    return `<section class="chain-stage" data-chain-stage="${i}">
      <header class="chain-stage-top"><div><span class="chain-counter">${i+1}</span><b>${safe(stageTitle(r,i))}</b>
        <span class="badge ${existing?'published':'draft'}">${existing?'No banco':'Novo'}</span></div>
        <nav aria-label="Organizar etapas"><button type="button" title="Subir etapa" class="chain-mini" data-action="chainUp" data-index="${i}" ${i===0?'disabled':''}>↑</button>
        <button type="button" title="Descer etapa" class="chain-mini" data-action="chainDown" data-index="${i}" ${i===wizard.rows.length-1?'disabled':''}>↓</button>
        <button type="button" class="chain-mini chain-danger" title="Remover etapa" data-action="chainRemove" data-index="${i}" ${wizard.rows.length<=2?'disabled':''}>✕</button></nav>
      </header>
      <div class="chain-grid">
        <label class="chain-field"><span>Fonte desta etapa</span><select data-chain-index="${i}" data-chain-field="mode">
          <option value="new" ${existing?'':'selected'}>Criar Pokémon novo</option>
          <option value="existing" ${existing?'selected':''}>Usar Pokémon do banco</option></select></label>
        ${existing?'':drawArt(r,i)}
        ${existing?`<label class="chain-field"><span>Espécie existente</span>
          <input type="search" data-chain-filter="${i}" placeholder="Filtrar opções por nome ou slug…" autocomplete="off">
          <select data-chain-index="${i}" data-chain-field="existingId" id="chainExisting${i}">${options}</select></label>
          <div class="chain-note">Os dados de ${safe(r.name)} serão preservados; apenas os vínculos evolutivos serão atualizados.</div>`:
          `<label class="chain-field"><span>Nome do Pokémon *</span><input required maxlength="120" placeholder="Ex.: Krillia" data-chain-index="${i}" data-chain-field="name" value="${safe(r.name)}"></label>
          <label class="chain-field"><span>Slug único</span><input maxlength="120" placeholder="ex.: krillia" data-chain-index="${i}" data-chain-field="slug" value="${safe(r.slug)}"></label>
          <label class="chain-field"><span>Classe</span><select data-chain-index="${i}" data-chain-field="classification">${classOptions(r.classification)}</select></label>
          <label class="chain-field"><span>Nº Pokédex (opcional)</span><input type="number" min="1" max="999999" data-chain-index="${i}" data-chain-field="dex" value="${safe(r.dex)}"></label>
          <label class="chain-field"><span>Tipo 1</span><select data-chain-index="${i}" data-chain-field="type1">${typeOptions(r.type1)}</select></label>
          <label class="chain-field"><span>Tipo 2</span><select data-chain-index="${i}" data-chain-field="type2">${typeOptions(r.type2,true)}</select></label>
          <div class="chain-stats-title">Base Stats <b data-chain-bst="${i}">BST ${bst}</b></div>
          <div class="chain-stats">${stats}</div>
          <label class="chain-field chain-full"><span>Descrição rápida (opcional)</span><input maxlength="500" placeholder="Pokémon personalizado, detalhes da espécie…" data-chain-index="${i}" data-chain-field="description" value="${safe(r.description)}"></label>
          ${drawAbilities(r,i)}
          ${i?`<div class="chain-inherit chain-full"><label><input type="checkbox" data-chain-index="${i}" data-chain-inherit ${r.inherit!==false?'checked':''}> Herdar Moves de ${safe(stageTitle(wizard.rows[i-1],i-1))}</label>
            <span class="chain-bst-tool">BST alvo <input type="number" min="60" max="900" step="5" data-chain-index="${i}" data-chain-field="bstTarget" value="${safe(r.bstTarget||bst)}">
            <button type="button" class="btn btn-outline btn-sm" data-action="chainScale" data-index="${i}" title="Usa a mesma proporção de stats da etapa anterior">Escalar da etapa anterior</button></span></div>`:''}`}
      </div>
      ${i?`<div class="chain-method">
        <span class="chain-method-symbol">↓</span><div class="chain-method-fields">
          <label class="chain-field"><span>Método para evoluir de ${safe(stageTitle(wizard.rows[i-1],i-1))} até aqui</span>
            <input maxlength="300" placeholder="Ex.: Nível 24 / Pedra especial / Amizade alta" data-chain-index="${i}" data-chain-field="requirements" value="${safe(r.requirements)}"></label>
          <label class="chain-field chain-level"><span>Nível (opcional)</span><input type="number" min="1" max="999" data-chain-index="${i}" data-chain-field="level" value="${safe(r.level)}" placeholder="24"></label>
        </div></div>`:'<div class="chain-base-tag">ESTÁGIO INICIAL</div>'}
    </section>`;
  }
  function drawArt(r,i){
    return `<div class="chain-field chain-art"><span>Arte (opcional)</span><div class="chain-art-row">
      <label class="chain-art-pick" title="Escolher imagem">${r.artUrl?`<img src="${safe(r.artUrl)}" alt="Arte de ${safe(stageTitle(r,i))}">`:'<span aria-hidden="true">＋</span>'}
        <input type="file" accept="image/png,image/jpeg,image/webp" data-chain-art="${i}" aria-label="Arte de ${safe(stageTitle(r,i))}"></label>
      <div class="chain-art-info">${r.artFile?`<b>${safe(r.artFile.name)}</b><button type="button" class="btn btn-outline btn-sm" data-action="chainArtClear" data-index="${i}">Remover</button>`:
        '<b>Toque para escolher a imagem</b><small>PNG transparente, JPEG ou WebP · até 10 MB</small>'}</div></div></div>`;
  }
  function drawAbilities(r,i){
    const list=stageAbilities(i);
    const from=i?safe(stageTitle(wizard.rows[i-1],i-1)):'';
    const note=!list.length?'Nenhuma Ability ainda. Use uma do banco ou crie uma personalizada.':
      !r.abilityTouched&&i?`Copiadas de ${from}. Edite, remova ou adicione outras.`:'Digite o nome de uma Ability do banco para preencher o efeito, ou escreva uma nova.';
    return `<div class="chain-abil chain-full"><div class="chain-abil-head"><div><b>Abilities</b><small>${note}</small></div>
      <button type="button" class="btn btn-outline btn-sm" data-action="chainAbilityAdd" data-index="${i}" ${list.length>=6?'disabled':''}>＋ Ability personalizada</button></div>
      ${list.map((a,k)=>`<div class="chain-abil-row">
        <input list="chainAbilityNames" maxlength="80" autocomplete="off" placeholder="Nome em inglês (ex.: Intimidate)" aria-label="Nome da Ability ${k+1}" data-chain-ability="${i}" data-k="${k}" data-sub="name" value="${safe(a.name)}">
        <textarea rows="2" maxlength="1500" placeholder="Efeito em português" aria-label="Efeito da Ability ${k+1}" data-chain-ability="${i}" data-k="${k}" data-sub="text">${safe(a.text)}</textarea>
        <button type="button" class="chain-mini chain-danger" title="Remover Ability" data-action="chainAbilityRemove" data-index="${i}" data-k="${k}">✕</button></div>`).join('')}</div>`;
  }
  function setArt(i,file){
    const r=wizard?.rows[i];if(!r||!file)return;
    if(!ART_TYPES[file.type]||!/\.(png|jpe?g|webp)$/i.test(file.name))return toast('Aceito apenas PNG, JPEG ou WebP.','error');
    if(file.size<1||file.size>10485760)return toast('A arte deve ter até 10 MB.','error');
    if(r.artUrl)URL.revokeObjectURL(r.artUrl);
    r.artFile=file;r.artUrl=URL.createObjectURL(file);wizard.dirty=true;drawWizard();
  }
  function clearArt(i){const r=wizard?.rows[i];if(!r)return;if(r.artUrl)URL.revokeObjectURL(r.artUrl);r.artFile=null;r.artUrl='';wizard.dirty=true;drawWizard();}
  function touchAbilities(i){const r=wizard.rows[i];const list=stageAbilities(i);r.abilities=list;r.abilityTouched=true;return list;}
  function swap(i,j){if(!wizard||i<0||j<0||i>=wizard.rows.length||j>=wizard.rows.length)return;
    for(const k of [i,j])if(wizard.rows[k].mode==='new')touchAbilities(k);
    [wizard.rows[i],wizard.rows[j]]=[wizard.rows[j],wizard.rows[i]];wizard.dirty=true;drawWizard();}
  function setMode(i,mode){const row=wizard.rows[i];if(!row)return;
    const preserved={requirements:row.requirements,level:row.level};
    const candidate=gmItems().find(s=>!wizard.rows.some((r,j)=>i!==j&&r.id===s.id));
    wizard.rows[i]=mode==='existing'&&candidate?{...existingStage(candidate),...preserved}:
      {...newStage(),...preserved}; wizard.dirty=true;drawWizard();
    if(mode==='existing'&&!candidate)toast('Nenhuma espécie disponível para vincular. Crie uma espécie nova.','warning');
  }
  function setExisting(i,id){const row=wizard?.rows[i],s=byId(app.items,id);
    if(!row||!s)return;
    if(wizard.rows.some((r,j)=>j!==i&&r.id===id))return toast('Este Pokémon já aparece em outra etapa.','warning');
    const cid=s.evolution?.chainId;
    if(cid&&cid!==wizard.chainId)return toast('Este Pokémon pertence a outra linha. Abra a linha dele para continuar ou editar.','warning');
    {const ex=existingStage(s);wizard.rows[i]={...ex,requirements:clean(row.requirements)||ex.requirements,level:levelNumber(row.level)||ex.level};}
    wizard.dirty=true;drawWizard();
  }
  function scaleRow(i){
    const r=wizard.rows[i],prev=wizard.rows[i-1];if(!r||!prev||r.mode==='existing')return;
    const base=prev.mode==='existing'?(byId(app.items,prev.id)?.baseStats||prev.baseStats):prev.baseStats;
    const target=Math.max(60,Math.min(900,Number(r.bstTarget)||STATS.reduce((s,[k])=>s+(Number(r.baseStats[k])||0),0)));
    r.baseStats=scaleStats(base,target);r.bstTarget=target;wizard.dirty=true;drawWizard();
  }
  function openLinePool(){
    const M=window.POKEDEX_MOVE_PROFILES;if(!M)return;
    const last=[...wizard.rows].reverse().find(r=>r.mode==='new'||byId(app.items,r.id))||wizard.rows[0];
    const src=last.mode==='existing'?(byId(app.items,last.id)||last):last;
    const maxLevel=Math.max(50,Math.min(80,(Number(wizard.rows[wizard.rows.length-1].level)||36)+24));
    M.open({types:[src.type1,src.type2].filter(Boolean),stats:src.baseStats,maxLevel,
      title:'Move pool da linha evolutiva',subtitle:'Os golpes escolhidos entram em todos os estágios novos desta linha.',
      applyLabel:'Usar na linha',
      onApply:(entries,{profile})=>{wizard.pool={moves:entries,profileLabel:M.PROFILES[profile]?.label||profile};wizard.dirty=true;drawWizard();}});
  }
  // Abilities/Moves de cada estágio novo: herdados da etapa anterior + move pool da linha.
  function inheritedData(entries){
    const out=new Map();let prev=null;
    entries.forEach((e,i)=>{
      const row=wizard.rows[i];
      if(e.existing){const s=byId(app.items,e.id);prev={abilities:clone(s?.abilities||[]),moves:clone(s?.moves||[])};return;}
      let moves=[];
      const abilities=clone(stageAbilities(i)).filter(a=>a&&clean(a.name)).map(a=>({name:clean(a.name),text:clean(a.text)}));
      if(row?.inherit!==false&&prev){moves=clone(prev.moves).map(m=>({...m,learn:m.learn&&/herdado/i.test(m.learn)?m.learn:(m.learn||'herdado')}));}
      if(wizard.pool)moves=window.POKEDEX_MOVE_PROFILES.mergeMoves(moves,clone(wizard.pool.moves),false);
      if(abilities.length||moves.length)out.set(e.id,{abilities,moves});
      prev={abilities,moves};
    });
    return out;
  }
  function getPayload(){
    if(!wizard||wizard.rows.length<2||wizard.rows.length>8)throw Error('Informe de 2 a 8 estágios.');
    const slugs=new Set(), ids=new Set();
    return wizard.rows.map((r,i)=>{
      if(ids.has(r.id))throw Error('Um Pokémon não pode aparecer duas vezes na linha.');ids.add(r.id);
      const req=clean(r.requirements);const rawLevel=clean(r.level);const level=levelNumber(rawLevel);
      if(req.length>300)throw Error(`Método de evolução muito longo na etapa ${i+1}.`);
      if(rawLevel&&(!level||Number(level)<1||Number(level)>999))
        throw Error(`Nível de evolução inválido na etapa ${i+1}.`);
      if(i&& !req && !level)throw Error(`Informe o método ou o nível da evolução para ${r.name||'etapa '+(i+1)}.`);
      const requirements=req|| (i&&level?`Nível ${level}`:'');
      if(r.mode==='existing'){
        const current=byId(app.items,r.id);
        if(!current)throw Error(`Espécie existente indisponível na etapa ${i+1}. Atualize a Pokédex.`);
        if(current.evolution?.chainId&&current.evolution.chainId!==wizard.chainId)
          throw Error(`${current.name} já está ligado a outra linha evolutiva.`);
        return {id:r.id,existing:true,expectedRevision:r.expectedRevision,requirements,level};
      }
      const name=clean(r.name),key=slug(r.slug||name);
      if(!name||name.length>120)throw Error(`Preencha o nome da etapa ${i+1}.`);
      if(!key||key.length>120)throw Error(`Slug inválido em ${name}.`);
      if(slugs.has(key)||gmItems().some(s=>s.slug===key))
        throw Error(`O slug “${key}” já existe ou está repetido. Use um slug exclusivo.`);
      slugs.add(key);
      for(const a of stageAbilities(i)){
        if(!clean(a.name)&&clean(a.text))throw Error(`${name}: uma Ability está sem nome.`);
        if(clean(a.name).length>80)throw Error(`${name}: nome de Ability muito longo.`);
      }
      const dex=clean(r.dex);
      if(dex&&(!/^\d{1,6}$/.test(dex)||+dex<1||+dex>999999))throw Error(`Número Pokédex inválido para ${name}.`);
      if(!TYPES.includes(r.type1)||r.type2&&(!TYPES.includes(r.type2)||r.type1===r.type2))
        throw Error(`Tipagem inválida para ${name}.`);
      const stats={};for(const [k,label] of STATS){const raw=String(r.baseStats[k]);
        if(!/^\d{1,3}$/.test(raw)||+raw<1||+raw>999)throw Error(`${name}: ${label} deve estar entre 1 e 999.`);
        stats[k]=+raw;}
      return {id:r.id,existing:false,name,slug:key,dex:dex||null,
        classification:r.classification,type1:r.type1,type2:r.type2||'',
        baseStats:stats,category:clean(r.category),description:clean(r.description),requirements,level};
    });
  }
  /* Espécie publicada sem nenhuma edição pendente: mudar só o vínculo evolutivo
     não deve esconder a evolução do site e da ficha até alguém lembrar de
     republicar. Essas são republicadas na hora; as que têm outras edições
     pendentes continuam esperando o GM publicar. */
  const inSync=s=>Boolean(s&&s.status==='published'&&s.publishedRevision!=null&&Number(s.revision)===Number(s.publishedRevision)&&!s.repository?.sourceOnly);
  async function republishLinks(ids){
    const done=[],failed=[];
    for(const id of ids){
      const r=await app.client.rpc('pokedex_publish',{p_id:id});
      const name=byId(app.items,id)?.name||id;
      if(r.error)failed.push(`${name}: ${r.error.message}`);else done.push(name);
    }
    return {done,failed};
  }
  async function saveChain(){
    if(!isEditable()||!wizard||wizard.saving)return;
    let entries;
    try{entries=getPayload()}catch(e){toast(e.message,'error');return;}
    const shouldPublish=Boolean(wizard.publish);
    const noArt=wizard.rows.filter(r=>r.mode==='new'&&!r.artFile).map(r=>clean(r.name));
    if(shouldPublish && noArt.length && !confirm(
      `Publicar ${entries.length} Pokémon agora? ${noArt.join(', ')} ainda ${noArt.length>1?'estão':'está'} sem arte. Você pode cancelar e salvar apenas os rascunhos.`))return;
    const arts=wizard.rows.filter(r=>r.mode==='new'&&r.artFile).map(r=>({id:r.id,name:clean(r.name),file:r.artFile}));
    wizard.saving=true;
    const btn=document.getElementById('chainSaveButton');if(btn){btn.disabled=true;btn.textContent='Salvando estágios…';}
    let publishErrors=[];const publishedNames=[],publishedIds=[];
    const inherit=inheritedData(entries);
    const syncedBefore=entries.filter(e=>e.existing&&inSync(byId(app.items,e.id))).map(e=>e.id);
    try {
      if(app.mode==='demo'){
        const ids=entries.map(e=>e.id), names=entries.map(e=>e.existing?byId(app.items,e.id).name:e.name);
        for(let i=0;i<entries.length;i++){
          const e=entries[i],old=byId(app.items,e.id);
          const evolution={...(old?.evolution||{}),chainId:wizard.chainId,stage:i,
            previousId:i?ids[i-1]:null,nextIds:i<ids.length-1?[ids[i+1]]:[],
            previous:i?names[i-1]:'',next:i<ids.length-1?names[i+1]:'',
            requirements:e.requirements||'',level:e.level||''};
          const extra=inherit.get(e.id)||{abilities:[],moves:[]};
          const model=old?{...clone(old),evolution,revision:old.repository?.sourceOnly?1:(old.revision||1)+1,updatedAt:new Date().toISOString()}:
            {id:e.id,name:e.name,slug:e.slug,dex:e.dex?Number(e.dex):null,classification:e.classification,
             category:e.category,description:e.description,type1:e.type1,type2:e.type2,
             baseStats:e.baseStats,abilities:extra.abilities,evolution,moves:extra.moves,specialRules:'',notes:'',
             coverArtId:null,status:'draft',revision:1,publishedRevision:null,updatedAt:new Date().toISOString()};
          if(model.repository?.sourceOnly){delete model.repository;model.status='draft';model.publishedRevision=null;}
          app.items=app.items.filter(s=>s.id!==e.id).concat(model);
        }
        await demoPersist();
      }else{
        // Pokémon que só existem nos arquivos do Git entram no banco primeiro
        // (com arte, formas, Abilities e Moves), pelo mesmo caminho do editor.
        for(const e of entries){
          const cur=byId(app.items,e.id);
          if(!e.existing||!cur?.repository?.sourceOnly)continue;
          if(btn)btn.textContent=`Trazendo ${cur.name} para o banco…`;
          if(typeof saveDraft!=='function')throw Error(`${cur.name} vem dos arquivos do Git. Salve-o no painel GM antes de criar a evolução.`);
          const keep=wizard;openEditor(e.id);
          try{await saveDraft(false);}finally{wizard=keep;app.editor=null;}
          const adopted=byId(app.items,e.id);
          if(!adopted||adopted.repository?.sourceOnly)throw Error(`Não foi possível salvar ${cur.name} no banco.`);
          e.expectedRevision=adopted.revision;
        }
        const result=await app.client.rpc('pokedex_save_evolution_chain',
          {p_chain_id:wizard.chainId,p_entries:entries});
        if(result.error)throw result.error;
        for(const [id,data] of inherit){
          const upd=await app.client.from('pokedex_species').update({abilities:data.abilities,moves:data.moves}).eq('id',id);
          if(upd.error)publishErrors.push(`${entries.find(x=>x.id===id)?.name||id}: Abilities/Moves não copiados (${upd.error.message})`);
        }
        await loadCatalog();
      }
      // Artes: cada etapa nova recebe a imagem pelo mesmo caminho do editor
      // (miniatura, armazenamento e vínculo de capa), já com o Pokémon no banco.
      for(const a of arts){
        if(btn)btn.textContent=`Enviando arte de ${a.name}…`;
        const keep=wizard;
        try{
          if(typeof handleArt!=='function')throw Error('envio indisponível');
          openEditor(a.id);
          if(app.editor?.model?.id!==a.id)throw Error('Pokémon não encontrado depois de salvar');
          if(app.editor.model.dex!=null&&!Number.isInteger(app.editor.model.dex))app.editor.model.dex=Number(app.editor.model.dex)||null;
          await handleArt(a.file,'species');
          if(!app.editor?.model?.coverArtId)throw Error('imagem recusada');
          await saveDraft(false);
        }catch(err){publishErrors.push(`${a.name}: arte não salva (${err.message||err}). Adicione pelo editor.`);}
        finally{wizard=keep;app.editor=null;}
      }
      if(shouldPublish){
        if(btn)btn.textContent='Publicando…';
        if(app.mode==='demo'){
          for(const e of entries){const s=byId(app.items,e.id);if(!s)continue;s.status='published';
            s.publishedRevision=s.revision;s.publishedAt=new Date().toISOString();
            app.published=app.published.filter(p=>p.id!==e.id).concat({...clone(s),notes:''});
            publishedNames.push(s.name);publishedIds.push(s.id);
          }
          await demoPersist();
        }else{
          for(const e of entries){
            const result=await app.client.rpc('pokedex_publish',{p_id:e.id});
            const name=e.name||byId(app.items,e.id)?.name||e.id;
            if(result.error)publishErrors.push(`${name}: ${result.error.message}`);
            else {publishedNames.push(name);publishedIds.push(e.id);}
          }
        }
      }
      if(app.mode!=='demo'&&!shouldPublish&&syncedBefore.length){
        if(btn)btn.textContent='Atualizando o site…';
        const r=await republishLinks(syncedBefore);
        publishedNames.push(...r.done);publishedIds.push(...syncedBefore.filter(id=>r.done.includes(byId(app.items,id)?.name||id)));
        publishErrors.push(...r.failed);
      }
      if(app.mode!=='demo'&&(arts.length||shouldPublish||syncedBefore.length))await loadCatalog();
      const snapshot=clone(entries), msg=publishErrors.length?
        `Linha salva, mas ${publishErrors.length} item(ns) precisam de atenção.`:
        shouldPublish?`${entries.length} estágio(s) salvos e publicados.`:
        `${entries.length} estágio(s) vinculados em rascunho. Agora complete cada um e publique.`;
      wizard=null;render();
      modalShell('Linha evolutiva salva',msg,
        `<div class="modal-body chain-result"><div class="chain-info"><strong>✓ Linha vinculada</strong>
        ${shouldPublish?'As etapas publicadas já estão disponíveis na Pokédex pública.':'Os Pokémon já estão no seu banco GM; a publicação é feita quando você decidir.'}</div>
        ${snapshot.map((e,i)=>`<div class="chain-done"><span class="chain-counter">${i+1}</span><span class="chain-done-art">${byId(app.items,e.id)?artTag(byId(app.items,e.id)):''}</span>
          <b>${safe(e.name||byId(app.items,e.id)?.name||'Pokémon')}</b>
          <span class="badge ${publishedIds.includes(e.id)?'published':'draft'}">${publishedIds.includes(e.id)?'Publicado':'Salvo'}</span>
          <button class="btn btn-outline btn-sm" data-action="chainEditStage" data-id="${safe(e.id)}">Editar</button></div>`).join('')}
        ${publishErrors.length?`<div class="chain-error">Alguns passos não foram concluídos. Corrija pelo editor de cada Pokémon:<br>${publishErrors.map(e=>safe(e)).join('<br>')}</div>`:''}
        <p class="chain-footnote">O GM pode adicionar novas evoluções usando o botão "Continuar esta linha" nos detalhes de um estágio.</p>
        </div>`,`<button class="btn btn-outline" data-action="closeModal">Fechar</button>`);
      document.getElementById('modal').dataset.kind='chain-result';
      hydrateArt(document.getElementById('modal'));
      toast(msg,publishErrors.length?'warning':'success');
    }catch(err){toast('Não foi possível salvar a linha: '+(err.message||err),'error');
      if(wizard&&!document.getElementById('chainBody')){wizard.focus=null;shellWizard();}
      const btn=document.getElementById('chainSaveButton');
      if(btn){btn.disabled=false;btn.textContent='Tentar salvar novamente';}
    }finally{if(wizard)wizard.saving=false;}
  }
  function renderDrawer(item,form=false){
    const s=form?byId(visible(),item.speciesId):item;
    if(!s)return;
    const all=visible();
    let members=s.evolution?.chainId?all.filter(x=>x.evolution?.chainId===s.evolution.chainId):[];
    members=members.sort((a,b)=>(Number(a.evolution?.stage)||0)-(Number(b.evolution?.stage)||0));
    const target=document.querySelector('#drawer .drawer-content');
    if(!target)return;
    document.getElementById('chainDrawerSection')?.remove();
    const old=s.evolution||{};
    if(members.length===0 && !old.previous && !old.next && !isEditable())return;
    const markup=members.length?
      `<div class="chain-drawer-scroll">${members.map((m,i)=>`
        <button class="chain-drawer-card ${m.id===s.id?'chain-current':''}" data-action="detail" data-id="${safe(m.id)}" data-is-form="0">
          <span class="chain-drawer-image">${artTag(m)}</span>
          <span><b>${safe(m.name)}</b><small>${safe(m.type1)}${m.type2?' / '+safe(m.type2):''}</small>
          ${i&&m.evolution?.requirements?`<small class="chain-evo-req">${safe(m.evolution.requirements)}</small>`:''}</span>
        </button>${i<members.length-1?'<span class="chain-drawer-arrow">·</span>':''}`).join('')}</div>`:
      `<div class="drawer-list">${old.previous?`Anterior: ${safe(old.previous)}<br>`:''}${old.next?`Próxima: ${safe(old.next)}`:''}</div>`;
    const box=document.createElement('section');box.id='chainDrawerSection';box.className='chain-drawer-section';
    box.innerHTML=`<h3 class="subheading">⤳ LINHA EVOLUTIVA</h3>${markup}
       ${isEditable()?`<button class="btn btn-primary btn-sm chain-new-evo" data-action="chainFromDetail" data-id="${safe(s.id)}">＋ Criar nova evolução</button>`:''}`;
    target.appendChild(box);
    if(isEditable())box.insertAdjacentHTML('beforeend',`<button class="btn btn-good btn-sm" data-action="chainSplit" data-id="${safe(s.id)}" style="margin-top:10px">＋ Adicionar evolução alternativa existente</button>`);
    hydrateArt(box);
  }

  document.addEventListener('click',event=>{
    const el=event.target.closest('[data-action]');
    if(!el||!ACTIONS.has(el.dataset.action))return;
    event.preventDefault();event.stopImmediatePropagation();
    const index=Number(el.dataset.index),act=el.dataset.action;
    if(act==='chainWizard')openWizard();
    else if(act==='chainFromDetail')openWizard(el.dataset.id);
    else if(act==='chainFromEditor')openWizard(app.editor?.model?.id);
    else if(act==='chainAdd' && wizard && wizard.rows.length<8){wizard.rows.push(newStage(wizard.rows[wizard.rows.length-1]));wizard.dirty=true;drawWizard();}
    else if(act==='chainScale' && wizard){scaleRow(index);}
    else if(act==='chainPool' && wizard){openLinePool();}
    else if(act==='chainPoolClear' && wizard){wizard.pool=null;drawWizard();}
    else if(act==='chainRemove' && wizard && wizard.rows.length>2){wizard.rows.splice(index,1);wizard.dirty=true;drawWizard();}
    else if(act==='chainUp')swap(index,index-1);
    else if(act==='chainDown')swap(index,index+1);
    else if(act==='chainSave')saveChain();
    else if(act==='chainEditStage'){closeModal(true);openEditor(el.dataset.id);}
    else if(act==='chainArtClear' && wizard)clearArt(index);
    else if(act==='chainAbilityAdd' && wizard){const list=touchAbilities(index);if(list.length<6){list.push({name:'',text:''});wizard.dirty=true;drawWizard();
      requestAnimationFrame(()=>document.querySelector(`[data-chain-ability="${index}"][data-k="${list.length-1}"][data-sub="name"]`)?.focus());}}
    else if(act==='chainAbilityRemove' && wizard){const list=touchAbilities(index);list.splice(Number(el.dataset.k),1);wizard.dirty=true;drawWizard();}
  },true);
  document.addEventListener('input',event=>{
    if(!wizard||document.getElementById('modal')?.dataset.kind!=='chain-wizard')return;
    const el=event.target;
    if(el.dataset.chainFilter!=null){
      const select=document.getElementById('chainExisting'+el.dataset.chainFilter);if(!select)return;
      const q=el.value.trim().toLowerCase();
      for(const option of select.options)option.hidden=!!q&&!option.textContent.toLowerCase().includes(q);
      return;
    }
    if(el.dataset.chainAbility!=null){
      const i=+el.dataset.chainAbility,list=touchAbilities(i),a=list[+el.dataset.k];if(!a)return;
      a[el.dataset.sub==='text'?'text':'name']=el.value;wizard.dirty=true;return;
    }
    const i=el.dataset.chainIndex;
    if(i==null)return;
    const r=wizard.rows[+i];if(!r)return;
    if(el.dataset.chainStat){r.baseStats[el.dataset.chainStat]=el.value;
      const bst=document.querySelector(`[data-chain-bst="${i}"]`);
      if(bst)bst.textContent='BST '+STATS.reduce((sum,[k])=>sum+(Number(r.baseStats[k])||0),0);
    }else if(el.dataset.chainField){
      const field=el.dataset.chainField;
      if(field==='mode'||field==='existingId')return;
      const before=r[field];
      r[field]=el.value;
      if(field==='type1'||field==='type2'||field==='classification'){
        // propaga para as próximas etapas novas que ainda estavam iguais
        let changed=false;
        for(let j=+i+1;j<wizard.rows.length;j++){const n=wizard.rows[j];if(n.mode!=='new'||n[field]!==before)break;n[field]=el.value;changed=true;}
        if(changed){drawWizard();return;}
      }
      if(field==='slug')r.slugEdited=true;
      if(field==='name'&&!r.slugEdited){r.slug=slug(el.value);
        const input=document.querySelector(`[data-chain-index="${i}"][data-chain-field="slug"]`);
        if(input)input.value=r.slug;}
    }
    wizard.dirty=true;preview();
  });
  document.addEventListener('change',event=>{
    if(!wizard||document.getElementById('modal')?.dataset.kind!=='chain-wizard')return;
    const el=event.target;
    if(el.id==='chainPublishAll'){wizard.publish=el.checked;return;}
    if(el.dataset.chainArt!=null){setArt(+el.dataset.chainArt,el.files?.[0]);return;}
    if(el.dataset.chainAbility!=null&&el.dataset.sub==='name'){
      // Ability do banco: completa o efeito quando ele ainda está vazio.
      const list=touchAbilities(+el.dataset.chainAbility),a=list[+el.dataset.k],m=a&&libraryAbility(a.name);
      if(m){a.name=m.name;el.value=m.name;if(!clean(a.text)){a.text=m.description||'';
        const t=el.parentElement.querySelector('textarea');if(t)t.value=a.text;}}
      return;
    }
    if(el.dataset.chainInherit!=null){const r=wizard.rows[+el.dataset.chainIndex];if(r){r.inherit=el.checked;wizard.dirty=true;}return;}
    const i=el.dataset.chainIndex;if(i==null)return;
    if(el.dataset.chainField==='mode')setMode(+i,el.value);
    else if(el.dataset.chainField==='existingId')setExisting(+i,el.value);
  });
  if(!document.getElementById('evolutionChainStyles')){
    const style=document.createElement('style');style.id='evolutionChainStyles';
    style.textContent=`
      .chain-body,.chain-foot-help,.chain-edit-link,.chain-drawer-section{--sub:color-mix(in srgb,var(--text) 80%,var(--surface))}.chain-modal{max-width:1080px}.chain-body{padding-bottom:28px}.section-actions{flex-wrap:wrap}
      .chain-edit-link{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;background:var(--surface2);border:3px solid var(--ink);border-radius:10px;margin-bottom:18px}.chain-edit-link b{color:var(--text)}.chain-edit-link span{color:var(--sub);font-size:12px}
      .chain-info{border:3px solid var(--ink);border-radius:12px;background:var(--surface2);padding:17px 20px;line-height:1.65;color:var(--text)}
      .chain-info strong{display:block;font-weight:800;font-size:14px;margin-bottom:5px;color:var(--text)}
      .chain-preview{display:flex;gap:8px;align-items:center;overflow-x:auto;padding:17px 0 22px;scrollbar-width:thin}
      .chain-preview-pill{display:flex;flex-direction:column;flex:0 0 auto;max-width:205px;min-width:115px;
        border:3px solid var(--ink);background:var(--surface2);border-radius:10px;padding:12px}
      .chain-preview-pill b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .chain-preview-pill small{color:var(--sub);font-size:12px;margin-top:5px;line-height:1.45}
      .chain-preview-arrow{color:var(--text);font-size:24px;flex:0 0 auto}
      .chain-stage{border:3px solid var(--ink);background:var(--surface);border-radius:13px;padding:20px;margin:0 0 16px}
      .chain-stage-top,.chain-stage-top>div,.chain-stage-top nav{display:flex;align-items:center;gap:10px}
      .chain-stage-top{justify-content:space-between;flex-wrap:wrap;padding-bottom:14px;border-bottom:3px solid var(--surface3)}
      .chain-stage-top b{font-size:15px}.chain-counter{display:inline-grid;place-items:center;flex:0 0 28px;
        height:28px;width:28px;border-radius:50%;background:var(--red);color:var(--accent-contrast);font-weight:900}
      .chain-mini{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:7px;
        background:var(--surface2);border:3px solid var(--ink);color:var(--text);cursor:pointer}
      .chain-mini:hover:not(:disabled){border-color:var(--red);background:var(--surface3)}
      .chain-mini:disabled{opacity:.3;cursor:not-allowed}.chain-danger{color:#ff9ca6}
      .chain-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px;padding-top:18px}
      .chain-field{display:flex;flex-direction:column;gap:7px;min-width:0;color:var(--text);font-weight:700;font-size:12px}
      .chain-field input,.chain-field select{width:100%;min-width:0;background:var(--surface2);border:3px solid var(--ink);
        border-radius:9px;color:var(--text);padding:11px 13px;min-height:43px}
      .chain-field input:focus,.chain-field select:focus{border-color:var(--red);outline:none}
      .chain-field input[type=search]{min-height:36px}.chain-field select option{background:var(--surface2);color:var(--text)}
      .chain-note{grid-column:1/-1;color:var(--sub);background:var(--surface2);padding:11px;border-radius:9px;font-size:12px}
      .chain-stats-title{grid-column:1/-1;color:var(--sub);display:flex;justify-content:space-between;
        font-size:12px;font-weight:800;letter-spacing:1px;padding-top:5px}
      .chain-stats-title b{color:var(--text)}.chain-stats{grid-column:1/-1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}
      .chain-stat{display:flex;flex-direction:column;gap:7px;min-width:0;font-size:12px;color:var(--text);font-weight:700}
      .chain-stat input{width:100%;min-width:0;text-align:center;font-size:15px;font-weight:800;
        padding:11px 4px;color:var(--text);background:var(--surface2);border:3px solid var(--ink);border-radius:8px}
      .chain-full{grid-column:1/-1}.chain-base-tag{font-size:12px;color:var(--text);font-weight:800;letter-spacing:1px;margin-top:15px}
      .chain-method{display:flex;gap:12px;border-top:3px solid var(--surface3);margin-top:17px;padding-top:15px;align-items:center}
      .chain-method-symbol{display:grid;place-items:center;color:var(--accent-contrast);background:var(--red);width:30px;height:30px;border-radius:50%;flex:0 0 30px}
      .chain-method-fields{display:flex;gap:12px;flex:1;min-width:0;align-items:end}.chain-method-fields .chain-field{flex:1}
      .chain-method-fields .chain-level{flex:0 0 135px}.chain-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px}
      .chain-toolbar span{font-size:12px;color:var(--sub)}.chain-publish-choice{display:flex;gap:12px;padding:17px;
        border:3px solid var(--ink);border-radius:12px;margin:22px 0 8px;background:var(--surface2);cursor:pointer}
      .chain-publish-choice input{width:20px;height:20px;flex:0 0 20px;accent-color:var(--red)}
      .chain-publish-choice span{display:flex;flex-direction:column;gap:6px}.chain-publish-choice small{font-weight:400;color:var(--sub);line-height:1.5}
      .chain-footnote,.chain-foot-help{color:var(--sub);font-size:12px;line-height:1.6}.chain-foot-help{margin-right:auto}
      .chain-result{display:flex;flex-direction:column;gap:10px}.chain-done{display:flex;align-items:center;gap:12px;
        background:var(--surface2);border:3px solid var(--ink);border-radius:10px;padding:11px 14px}
      .chain-done b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.chain-error{padding:14px;color:#fff;
        background:#7a1f2c;border:3px solid var(--ink);border-radius:9px;line-height:1.6}
      .chain-art-row{display:flex;align-items:center;gap:12px}
      .chain-art-pick{position:relative;display:grid;place-items:center;flex:0 0 64px;width:64px;height:64px;border-radius:12px;
        border:3px dashed var(--sub);background:var(--surface2);color:var(--text);font-size:24px;cursor:pointer;overflow:hidden}
      .chain-art-pick:hover,.chain-art-pick:focus-within{border-color:var(--red);background:var(--surface3)}
      .chain-art-pick img{width:100%;height:100%;object-fit:contain}
      .chain-art-pick input{position:absolute;inset:0;opacity:0;cursor:pointer}
      .chain-art-info{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;font-weight:600}
      .chain-art-info b{color:var(--text);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
      .chain-art-info small{color:var(--sub);font-weight:400}
      .chain-abil{display:flex;flex-direction:column;gap:9px;border:3px solid var(--ink);border-radius:11px;padding:13px;background:var(--surface2)}
      .chain-abil-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
      .chain-abil-head>div{display:flex;flex-direction:column;gap:4px}.chain-abil-head b{color:var(--text);font-size:12px}
      .chain-abil-head small{color:var(--sub);font-size:12px}
      .chain-abil-row{display:grid;grid-template-columns:minmax(0,200px) minmax(0,1fr) 30px;gap:8px;align-items:start}
      .chain-abil-row input,.chain-abil-row textarea{width:100%;min-width:0;background:var(--surface2);border:3px solid var(--ink);border-radius:9px;
        color:var(--text);padding:10px 12px;font:inherit;font-size:13px}
      .chain-abil-row textarea{resize:vertical;min-height:43px;line-height:1.45}
      .chain-abil-row input:focus,.chain-abil-row textarea:focus{border-color:var(--red);outline:none}
      .chain-abil-row .chain-mini{margin-top:6px}
      .chain-done-art{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px}.chain-done-art img{width:40px;height:40px;object-fit:contain}
      .chain-drawer-section{margin-top:24px;border-top:3px solid var(--surface3);padding-top:22px}
      .chain-drawer-section>.btn{margin-top:15px}.chain-drawer-scroll{display:flex;gap:7px;overflow-x:auto;
        align-items:stretch;padding:7px 0 10px}
      .chain-drawer-card{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:112px;width:132px;
        flex:0 0 132px;border:3px solid var(--ink);background:var(--surface2);border-radius:11px;padding:10px 8px;
        color:var(--text);cursor:pointer;text-align:center}.chain-drawer-card:hover,.chain-current{border-color:var(--red);background:var(--surface3)}
      .chain-drawer-image{display:flex;align-items:center;justify-content:center;width:75px;height:75px}
      .chain-drawer-image img{height:75px;width:75px;object-fit:contain}
      .chain-drawer-card b{display:block;font-size:12px}.chain-drawer-card small{display:block;font-size:12px;color:var(--sub);margin-top:5px}
      .chain-drawer-card .chain-evo-req{color:var(--text)}.chain-drawer-arrow{align-self:center;font-size:18px;color:var(--text)}
      @media(max-width:760px){.chain-grid{grid-template-columns:1fr}.chain-method-fields{flex-direction:column;align-items:stretch}
      .chain-method-fields .chain-level{flex:auto}.chain-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
      .chain-stage{padding:14px}.chain-foot-help{display:none}
      .chain-abil-row{grid-template-columns:minmax(0,1fr) 30px}.chain-abil-row textarea{grid-column:1/-1;grid-row:2}.chain-preview-pill{min-width:110px}.chain-drawer-card{min-width:100px;flex-basis:100px}}
    `;
    document.head.append(style);
  }

  // V5.0: ramificações entre espécies já cadastradas, sem recriar suas fichas.
  let splitParent=null;
  function openSplit(id){
    if(!isEditable())return toast('Entre como GM para vincular evoluções.','warning');
    const parent=byId(app.items,id);
    if(!parent)return toast('Selecione um Pokémon cadastrado.','warning');
    splitParent=parent.id;
    const candidates=gmItems().filter(s=>s.id!==id).sort((a,b)=>a.name.localeCompare(b.name));
    modalShell('Adicionar evolução alternativa', 'Vincule Pokémon já cadastrados, oficiais, reworks ou Fakemon. Nenhuma ficha será duplicada.',
      `<div class="modal-body"><div class="chain-info"><strong>${safe(parent.name)} → ?</strong>Selecione uma evolução para criar uma nova ramificação. As evoluções anteriores serão mantidas.</div>
      <div class="field-grid" style="margin-top:20px">
      <label class="field">Buscar Pokémon existente<input id="splitSearch" type="search" placeholder="Ex.: Pupitar de Elysium" autocomplete="off"></label>
      <label class="field">Evolução<select id="splitChild">${candidates.map(s=>`<option value="${safe(s.id)}">${safe(s.name)} · ${safe(s.classification)}</option>`).join('')}</select></label>
      <label class="field">Método / condição<input id="splitRequirement" placeholder="Ex.: Nível 30"></label>
      <label class="field">Nível (opcional)<input id="splitLevel" type="number" min="1" max="999" placeholder="30"></label></div>
      <p class="chain-footnote">A alteração será salva como rascunho. Publique os Pokémon alterados depois para atualizar a Pokédex dos jogadores.</p></div>`,
      '<button class="btn btn-outline" data-action="closeModal">Cancelar</button><button class="btn btn-primary" data-action="chainSplitSave" id="splitSaveButton">Vincular evolução</button>');
    document.getElementById('modal').dataset.kind='chain-split';
    document.getElementById('splitSearch').addEventListener('input',e=>{
      const q=e.target.value.trim().toLocaleLowerCase();
      const select=document.getElementById('splitChild');
      select.innerHTML=candidates.filter(s=>(s.name+' '+s.slug).toLocaleLowerCase().includes(q))
        .map(s=>`<option value="${safe(s.id)}">${safe(s.name)} · ${safe(s.classification)}</option>`).join('');
    });
  }
  async function saveSplit(){
    const parent=byId(app.items,splitParent);
    const child=byId(app.items,document.getElementById('splitChild')?.value);
    const requirement=clean(document.getElementById('splitRequirement')?.value);
    const rawSplitLevel=clean(document.getElementById('splitLevel')?.value);const level=levelNumber(rawSplitLevel);
    if(!parent||!child||parent.id===child.id)return toast('Selecione dois Pokémon diferentes.','error');
    if(rawSplitLevel&&(!level||+level<1||+level>999))return toast('Nível inválido.','error');
    if(!requirement&&!level)return toast('Informe o método ou nível de evolução.','error');
    if((parent.evolution?.nextIds||[]).includes(child.id))return toast('Esta evolução já está vinculada.','warning');
    if(child.evolution?.previousId&&child.evolution.previousId!==parent.id)return toast('Esta espécie já tem outra pré-evolução. Edite primeiro o vínculo existente.','warning');
    if(parent.evolution?.previousId===child.id)return toast('Não é possível criar um ciclo evolutivo.','error');
    const pc=parent.evolution?.chainId,cc=child.evolution?.chainId;
    if(pc&&cc&&pc!==cc)return toast('Estas espécies pertencem a linhas diferentes. Una ou remova o vínculo anterior antes.','warning');
    const cid=pc||cc||crypto.randomUUID();
    const pe={...parent.evolution,chainId:cid,stage:Number(parent.evolution?.stage)||0,
      nextIds:[...new Set([...(parent.evolution?.nextIds||[]),child.id])],
      next:[...new Set([parent.evolution?.next,child.name].filter(Boolean))].join(' / ')};
    const ce={...child.evolution,chainId:cid,stage:(Number(parent.evolution?.stage)||0)+1,
      previousId:parent.id,previous:parent.name,requirements:requirement||'Nível '+level,level};
    const btn=document.getElementById('splitSaveButton');if(btn){btn.disabled=true;btn.textContent='Vinculando…';}
    const syncedBefore=[parent,child].filter(inSync).map(s=>s.id);let pubNote='';
    try{
      if(app.mode==='demo'){
        for(const [item,evo] of [[parent,pe],[child,ce]]){
          item.evolution=evo;item.revision=(item.revision||1)+1;
          item.updatedAt=new Date().toISOString();
        }
        await demoPersist();
      }else{
        // Both writes use revision guards to avoid overwriting concurrent GM edits.
        const p=await app.client.from('pokedex_species').update({evolution:pe})
          .eq('id',parent.id).eq('revision',parent.revision).select('id').maybeSingle();
        if(p.error)throw p.error;
        if(!p.data)throw Error('A pré-evolução foi modificada em outra sessão. Atualize a página.');
        const c=await app.client.from('pokedex_species').update({evolution:ce})
          .eq('id',child.id).eq('revision',child.revision).select('id').maybeSingle();
        if(c.error||!c.data){
          // Roll back only if the parent still has the evolution written by this operation.
          const rollback=await app.client.from('pokedex_species').update({evolution:parent.evolution||{}})
            .eq('id',parent.id).contains('evolution',{chainId:cid,nextIds:pe.nextIds});
          if(rollback.error)console.warn('Reversão manual pode ser necessária',rollback.error);
          throw c.error||Error('A evolução foi alterada em outra sessão.');
        }
        if(syncedBefore.length){
          if(btn)btn.textContent='Atualizando o site…';
          const r=await republishLinks(syncedBefore);
          pubNote=r.failed.length?` Não consegui republicar: ${r.failed.join('; ')}.`:` ${r.done.join(' e ')} já ${r.done.length>1?'aparecem':'aparece'} com a evolução no site e na ficha.`;
        }
        await loadCatalog();
      }
      const pending=[parent,child].filter(s=>s.status==='published'&&!syncedBefore.includes(s.id)).map(s=>s.name);
      closeModal(true);render();toast('Evolução vinculada.'+pubNote+(pending.length?` ${pending.join(' e ')} ${pending.length>1?'têm':'tem'} outras edições pendentes: publique quando estiverem prontas.`:''),'success');
    }catch(e){toast('Erro ao vincular: '+(e.message||e),'error');}
    finally{if(btn&&document.contains(btn)){btn.disabled=false;btn.textContent='Vincular evolução';}}
  }
  document.addEventListener('click',event=>{
    const el=event.target.closest('[data-action]');
    if(!el||!['chainSplit','chainSplitSave'].includes(el.dataset.action))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(el.dataset.action==='chainSplit')openSplit(el.dataset.id);
    else saveSplit();
  },true);
  addButtons();
  window.POKEDEX_EVOLUTION={renderDrawer};
};