/* =========================================================================
   Pokédex GM — itens
   Os itens criados aqui ficam em pokedex_items e a Ficha os coloca na Mochila,
   na Loja, no "segurando" e na evolução. O ícone é montado a partir dos modelos
   de assets/itens-modelos.png (R = material, G = tom) e guardado pronto.
   data = {nome, uso:'evo|segurar|outro', desc, preco, loja, fx, icone:{m,a,b}, img}
   window.POKEDEX_ITENS = {setup, todos, icone, escolhe, abre, edita}
   ========================================================================= */
((root)=>{
  'use strict';
  const MODELOS=['pedra','cristal','orbe','gema','escama','pano','amuleto','presa','pena','frasco','fruta','flor','pergaminho','disco','chave','mascara','sino','anel'];
  const NOMES={pedra:'Pedra',cristal:'Cristal',orbe:'Orbe',gema:'Medalhão',escama:'Escama',pano:'Pano',amuleto:'Amuleto',presa:'Presa',pena:'Pena',frasco:'Frasco',fruta:'Fruta',flor:'Flor',pergaminho:'Pergaminho',disco:'Disco',chave:'Chave',mascara:'Máscara',sino:'Sino',anel:'Anel'};
  const CORES=['#e23c44','#f07828','#f0b030','#48b450','#28a890','#3c94ec','#4854c4','#9058e4','#e4609c','#b47444','#d8dce8','#565e74'];
  const USOS={evo:'Evolução',segurar:'Segurar',outro:'Outro'};
  /* itens de evolução que já existem na Ficha */
  const OFICIAIS='Fire Stone|Water Stone|Thunder Stone|Leaf Stone|Moon Stone|Sun Stone|Shiny Stone|Dusk Stone|Dawn Stone|Ice Stone|Oval Stone|Kings Rock|Metal Coat|Dragon Scale|Up Grade|Dubious Disc|Protector|Electirizer|Magmarizer|Reaper Cloth|Prism Scale|Razor Claw|Razor Fang|Deep Sea Tooth|Deep Sea Scale|Sachet|Whipped Dream|Sweet Apple|Tart Apple|Syrupy Apple|Cracked Pot|Chipped Pot|Galarica Cuff|Galarica Wreath|Black Augurite|Peat Block|Auspicious Armor|Malicious Armor|Metal Alloy|Linking Cord|Life Vest'.split('|').map(n=>({slug:n.toLowerCase().replace(/ /g,'-'),nome:n==='Kings Rock'?"King's Rock":n==='Up Grade'?'Up-Grade':n,uso:'evo',oficial:true}));
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),cl=v=>Math.max(0,Math.min(255,Math.round(v)));
  const mix=(a,b,t)=>a.map((v,i)=>cl(v+(b[i]-v)*t));
  /* seis tons da mesma cor: a luz puxa para o creme e a sombra para o roxo */
  const rampa=h=>{const c=rgb(h);return [mix(c,[255,250,236],.72),mix(c,[255,240,214],.36),c,mix(c,[44,16,72],.36),mix(c,[30,12,56],.62),mix(c,[22,8,42],.8)];};
  const FIXAS={4:['#ffffff','#eaf6ff','#c4dcec','#90b0c8','#5c7c98','#34506c'],5:['#fffdf0','#f8ecd0','#e4cca4','#c09c78','#8c6854','#5c3c38'],6:['#f8dcb0','#dca870','#b47444','#84482c','#582c20','#381a18'],7:Array(6).fill('#201830')};
  /* px = RGBA do modelo; devolve RGBA pintado */
  function pinta(px,a,b){const A=rampa(a),B=rampa(b),o=new Uint8ClampedArray(px.length);for(let i=0;i<px.length;i+=4){if(px[i+3]<128)continue;const m=Math.floor(px[i]/10),t=Math.min(5,Math.floor(px[i+1]/40)),c=m===1?A[t]:m===2?B[t]:m===3?(t<5?[255,255,255]:A[5]):rgb((FIXAS[m]||FIXAS[4])[t]);o[i]=c[0];o[i+1]=c[1];o[i+2]=c[2];o[i+3]=255;}return o;}
  const slug=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
  const FXN=['auraAcc','foeAcc','acc','crit','statX','qdN','allQD','endHeal'];
  function limpaFx(f){const o={};for(const [k,v] of Object.entries(f||{})){if(v===''||v==null)continue;if(FXN.includes(k)){if(Number(v)>0)o[k]=Number(v);}else o[k]=String(v);}if(!o.stat)delete o.statX;else o.statX||=1.5;if(!o.qdType)delete o.qdN;else o.qdN||=1;return o;}
  function limpa(d){const uso=USOS[d.uso]?d.uso:'outro',fx=uso==='segurar'?limpaFx(d.fx):{};return {nome:String(d.nome||'').trim().slice(0,60),uso,desc:String(d.desc||'').trim().slice(0,600),preco:Math.max(0,Math.min(9999999,Math.round(Number(d.preco)||0))),loja:!!d.loja,...(Object.keys(fx).length?{fx}:{}),...(d.icone?{icone:{m:MODELOS.includes(d.icone.m)?d.icone.m:'pedra',a:d.icone.a,b:d.icone.b}}:{}),img:/^data:image\/(png|webp);base64,/.test(d.img||'')?d.img:''};}
  if(typeof module!=='undefined'&&module.exports){module.exports={MODELOS,rampa,pinta,slug,limpa,limpaFx,OFICIAIS};return;}

  let A=null,L=[],folha=null,cam=null,pilha=[],regras=null;const esc=s=>A.esc(String(s??'')),$=(s,e=cam)=>e.querySelector(s);
  const todos=()=>[...L,...OFICIAIS.filter(o=>!L.some(i=>i.slug===o.slug))];
  const icone=s=>{const i=L.find(x=>x.slug===s);if(i)return i.img||'';return !s?'':s==='life-vest'?(root.POKEDEX_LEITOR?.FICHA||'')+'assets/items/life-vest.png':`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${encodeURIComponent(s)}.png`;};
  async function carrega(){if(A.app.mode==='demo'){try{L=JSON.parse(localStorage.getItem('pokedex-gm-itens')||'[]');}catch(e){}return L;}if(!A.app.client)return L;const {data,error}=await A.app.client.from('pokedex_items').select('slug,data').limit(1000);if(error)throw error;L=data.map(x=>({slug:x.slug,...x.data}));return L;}
  const imagem=()=>folha||=new Promise((ok,ko)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=24;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);ok(g);};i.onerror=()=>{folha=null;ko(Error('Os modelos de ícone não abriram.'));};i.src='assets/itens-modelos.png?v=1';});
  async function desenha(m,a,b){const g=await imagem(),x=MODELOS.indexOf(m)*24,d=g.getImageData(x,0,24,24),c=document.createElement('canvas');c.width=c.height=24;c.getContext('2d').putImageData(new ImageData(pinta(d.data,a,b),24,24),0,0);return c.toDataURL('image/png');}
  async function encolhe(f){const b=await createImageBitmap(f),k=Math.min(1,96/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const g=c.getContext('2d');g.imageSmoothingEnabled=k<1;g.imageSmoothingQuality='high';g.drawImage(b,0,0,c.width,c.height);b.close();return c.toDataURL('image/png');}

  /* janela por cima da ficha, para não perder o que está aberto */
  function camada(html,quem,cls=''){if(!cam){cam=document.createElement('div');cam.id='gmCamada';cam.hidden=true;document.body.append(cam);cam.addEventListener('click',clica);cam.addEventListener('input',digita);cam.addEventListener('change',digita);
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!cam.hidden){e.stopImmediatePropagation();volta();}},true);}
    cam.hidden=false;cam.innerHTML=`<div class="modal ed-jan ${cls}" role="dialog" aria-modal="true">${html}</div>`;pilha[pilha.length-1]=quem;}
  const abreCam=q=>{pilha.push(q);q();},volta=()=>{pilha.pop();if(pilha.length)pilha[pilha.length-1]();else{cam.hidden=true;cam.innerHTML='';}};
  const topo=(t,s)=>`<div class="modal-head"><div><h2>${t}</h2><p>${s}</p></div><button type="button" class="icon-btn" data-it="volta" aria-label="Fechar">✕</button></div>`;
  const usado=s=>(A.app.items||[]).filter(x=>x.evolution?.como&&(x.evolution.como.item===s||x.evolution.como.segurandoSlug===s)).map(x=>x.name);

  /* ---------- lista e escolha ---------- */
  let q='',aba='',esc_=null;
  function cartoes(){const n=slug(q).replace(/-/g,' '),R=todos().filter(i=>(!n||slug(i.nome).replace(/-/g,' ').includes(n))&&(!aba||(aba==='meus'?!i.oficial:i.oficial)));
    return R.map(i=>{const u=icone(i.slug);return `<button type="button" class="it-c" data-it="${esc_?'pega':i.oficial?'nada':'edita'}" data-s="${esc(i.slug)}"><span>${u?`<img src="${esc(u)}" alt="" loading="lazy">`:'<i class="ei e7"></i>'}</span><b>${esc(i.nome)}</b><small>${i.oficial?'Oficial':USOS[i.uso]}</small></button>`;}).join('')||`<p class="ev-vazio">${q?'Nenhum item com esse nome.':'Nenhum item criado ainda.'}</p>`;}
  function telaLista(){camada(`${topo(esc_?'Escolher item':'Itens',esc_?.para?`Para ${esc(esc_.de||'')} virar ${esc(esc_.para)}`:'Aparecem na Mochila e na Loja da Ficha')}<div class="modal-body"><div class="it-barra"><button type="button" class="btn btn-primary" data-it="novo">+ Criar item</button><input id="itBusca" type="search" placeholder="Buscar item" value="${esc(q)}" autocomplete="off"><div class="ed-seg">${[['','Todos'],['meus','Criados'],['of','Oficiais']].map(([k,t])=>`<button type="button" data-it="aba" data-v="${k}" class="${aba===k?'on':''}" aria-pressed="${aba===k}">${t}</button>`).join('')}</div></div><div class="it-grade" id="itGrade">${cartoes()}</div></div>`,telaLista,'larga');}
  function escolhe(cb,o={}){if(!A.app.gm)return;esc_={cb,...o};q='';aba='';abreCam(telaLista);}
  async function abre(){if(!A.app.gm)return;esc_=null;q='';aba='meus';try{await carrega();}catch(e){A.toast('Itens: '+(e.message||e),'error');}abreCam(telaLista);}

  /* ---------- criar e editar ---------- */
  let E=null;
  const FXS=()=>{const f=E.fx||={},o=(v,t,c)=>`<option value="${v}" ${String(c??'')===String(v)?'selected':''}>${t}</option>`,num=(k,t,m,s=1)=>`<label>${t}<input type="number" min="0" max="${m}" step="${s}" data-fx="${k}" value="${esc(f[k]??'')}" placeholder="0"></label>`;
    return `<div class="it-fx"><label>Atributo<select data-fx="stat">${o('','Nenhum',f.stat)}${[['atk','Attack'],['def','Defense'],['spa','Sp. Atk'],['spd','Sp. Def'],['spe','Speed']].map(([k,t])=>o(k,t,f.stat)).join('')}</select></label><label>Vezes<select data-fx="statX">${[1.1,1.2,1.3,1.5,2].map(x=>o(x,'×'+String(x).replace('.',','),f.statX||1.5)).join('')}</select></label>
      <label>+ dados no tipo<select data-fx="qdType">${o('','Nenhum',f.qdType)}${A.TYPES.map(t=>o(t,t,f.qdType)).join('')}</select></label>${num('qdN','Quantos dados',3)}${num('allQD','+ dados em todos os Moves',3)}
      <label>Cura por rodada<select data-fx="endHeal">${[['','Nada'],[.0625,'1/16 do HP'],[.125,'1/8 do HP'],[.25,'1/4 do HP']].map(([v,t])=>o(v,t,f.endHeal)).join('')}</select></label>${num('crit','Crítico + estágios',3)}${num('acc','+ Precisão',50,5)}${num('foeAcc','Inimigos − Precisão contra ele',50,5)}
      <label>Tipo secundário vira<select data-fx="vessel">${o('','Nenhum',f.vessel)}${A.TYPES.map(t=>o(t,t,f.vessel)).join('')}</select></label></div>`;};
  /* textos que a Arena entende por completo */
  const FRASES=['Com HP cheio, o usuário sobrevive a um ataque com 1 HP.','Recupera 1/8 do dano causado.','Golpes super efetivos causam +1 dado da QD.','O usuário ignora os perigos de entrada.','Inimigos não conseguem reduzir os estágios do usuário.','10% de chance de Flinch.','Consumido ao levar um golpe super efetivo; +2 estágios de Attack e Sp.Atk.','Golpes de soco causam +1 dado da QD.'];
  function telaEdita(){const i=E.icone||{};camada(`${topo(E.slug?esc(E.nome):'Criar item',E.slug?'Item criado':'Vale para a mesa inteira')}<div class="modal-body it-ed">
      <section class="it-arte"><div class="it-previa"><img id="itImg" src="${esc(E.img||'')}" alt="Ícone do item"></div>
        <div class="it-modelos" role="group" aria-label="Modelo do ícone">${MODELOS.map(m=>`<button type="button" data-it="modelo" data-v="${m}" class="${E.icone&&i.m===m?'on':''}" aria-pressed="${!!E.icone&&i.m===m}" title="${NOMES[m]}" aria-label="${NOMES[m]}"><img data-m="${m}" alt=""></button>`).join('')}</div>
        ${['a','b'].map((k,n)=>`<div class="it-cor"><span>${n?'Detalhe':'Cor'}</span>${CORES.map(c=>`<button type="button" data-it="cor" data-k="${k}" data-v="${c}" class="${i[k]===c?'on':''}" style="background:${c}" aria-label="${c}"></button>`).join('')}<input type="color" data-cor="${k}" value="${esc(i[k]||'#9058e4')}" aria-label="Outra cor"></div>`).join('')}
        <label class="btn btn-sm it-envia">Enviar minha imagem<input type="file" accept="image/png,image/jpeg,image/webp" data-it-arq hidden></label></section>
      <section class="it-dados"><label>Nome<input id="itNome" value="${esc(E.nome)}" maxlength="60" placeholder="Ex.: Lunar Shard" autocomplete="off"></label>
        <div><span class="ev-rot">Para que serve</span><div class="ed-seg">${Object.entries(USOS).map(([k,t])=>`<button type="button" data-it="uso" data-v="${k}" class="${E.uso===k?'on':''}" aria-pressed="${E.uso===k}">${t}</button>`).join('')}</div></div>
        <label>Descrição<textarea id="itDesc" rows="3" maxlength="600" placeholder="${E.uso==='evo'?'Ex.: Pedra fria que guarda a luz da lua.':E.uso==='segurar'?'Escreva o efeito ou use os campos abaixo':'O que este item faz'}">${esc(E.desc)}</textarea></label>
        ${E.uso==='segurar'?`<div class="it-lido" id="itLido" role="status"></div><details ${Object.keys(E.fx||{}).length?'open':''}><summary>Efeito em batalha</summary>${FXS()}</details><details><summary>Frases prontas</summary><div class="it-frases">${FRASES.map(f=>`<button type="button" data-it="frase">${esc(f)}</button>`).join('')}</div></details>`:''}
        <div class="it-loja"><label class="it-chk"><input type="checkbox" id="itLoja" ${E.loja?'checked':''}> Vender na Loja</label><label>Preço<input id="itPreco" type="number" min="0" step="100" value="${esc(E.preco)}"></label></div>
        ${E.slug&&usado(E.slug).length?`<p class="it-uso">Usado na evolução de <b>${esc(usado(E.slug).join(', '))}</b>.</p>`:''}</section></div>
      <div class="modal-foot">${E.slug?'<button type="button" class="btn btn-danger" data-it="apaga">Excluir</button>':''}<button type="button" class="btn" data-it="volta">Cancelar</button><button type="button" class="btn btn-primary" data-it="salva">${esc_&&!E.slug?'Criar e usar':'Salvar item'}</button></div>`,telaEdita,'larga');modelos();le();}
  async function modelos(){const e=E;try{const a=e.icone?.a||'#9058e4',b=e.icone?.b||'#f0b030';for(const i of cam.querySelectorAll('img[data-m]'))i.src=await desenha(i.dataset.m,a,b);if(e.icone){e.img=await desenha(e.icone.m,a,b);if(E===e&&$('#itImg'))$('#itImg').src=e.img;}}catch(x){A.toast(x.message,'error');}}
  const leitor=()=>regras||=new Promise((ok,ko)=>{const s=document.createElement('script');s.src=(root.POKEDEX_LEITOR?.FICHA||'../ficha-pokemon/')+'scripts/item-rules-v7.js?t='+new Date().toISOString().slice(0,13);s.onload=()=>root.hhItemRules?ok(root.hhItemRules):ko(Error());s.onerror=()=>{regras=null;ko(Error());};document.head.append(s);});
  async function le(){const el=$('#itLido');if(!el)return;let R;try{R=await leitor();}catch(e){el.textContent='Não consegui abrir as regras de batalha agora.';return;}const r=R.interpret({name:E.nome,description:'Segurado: '+E.desc,fx:limpaFx(E.fx),category:'held-items'}),T=(r.tags||[]).map(t=>t.label);el.className='it-lido'+(T.length?' ok':'');el.innerHTML=T.length?'<b>Na batalha</b>'+T.map(t=>`<span>${esc(t)}</span>`).join(''):E.desc?'A Arena não entendeu nenhum efeito neste texto. Use os campos abaixo ou uma frase pronta.':'Sem efeito em batalha ainda.';}
  function edita(i){E=i?JSON.parse(JSON.stringify(i)):{slug:'',nome:'',uso:esc_?.uso||'evo',desc:'',preco:3000,loja:false,fx:{},icone:{m:MODELOS[Math.floor(Math.random()*4)],a:CORES[Math.floor(Math.random()*9)],b:'#f0b030'},img:''};E.fx||={};abreCam(telaEdita);if(!i)$('#itNome')?.focus();}
  const grava=()=>{E.nome=$('#itNome').value;E.desc=$('#itDesc').value;E.preco=$('#itPreco').value;E.loja=$('#itLoja').checked;};
  async function salva(b){grava();const d=limpa(E),novo=!E.slug,s=E.slug||slug(d.nome);if(!s)return A.toast('Dê um nome ao item.','warning');if(novo&&todos().some(i=>i.slug===s))return A.toast('Já existe um item com esse nome.','warning');if(!d.img)return A.toast('Escolha um ícone.','warning');if(d.loja&&!d.preco)return A.toast('Escolha o preço para vender na Loja.','warning');b.disabled=true;
    try{if(A.app.mode==='demo'){L=L.filter(i=>i.slug!==s).concat({slug:s,...d});localStorage.setItem('pokedex-gm-itens',JSON.stringify(L));}else{const {error}=await A.app.client.from('pokedex_items').upsert({slug:s,data:d,updated_at:new Date().toISOString()},{onConflict:'slug'});if(error)throw error;L=L.filter(i=>i.slug!==s).concat({slug:s,...d});}}catch(e){b.disabled=false;return A.toast('O item não foi salvo: '+(e.message||e),'error');}
    A.toast(`${d.nome} salvo.`,'success');const i={slug:s,...d};if(esc_&&novo){const cb=esc_.cb;fecha();cb(i);}else volta();}
  const fecha=()=>{pilha=[];esc_=null;cam.hidden=true;cam.innerHTML='';};
  async function apaga(b){const u=usado(E.slug);if(!confirm(`Excluir ${E.nome}?${u.length?` A evolução de ${u.join(', ')} usa este item.`:''} Quem já tem o item continua com ele na Mochila, sem o ícone e o efeito.`))return;b.disabled=true;try{if(A.app.mode!=='demo'){const {error}=await A.app.client.from('pokedex_items').delete().eq('slug',E.slug);if(error)throw error;}L=L.filter(i=>i.slug!==E.slug);if(A.app.mode==='demo')localStorage.setItem('pokedex-gm-itens',JSON.stringify(L));A.toast('Item excluído.','success');volta();}catch(e){b.disabled=false;A.toast('Não excluiu: '+(e.message||e),'error');}}
  function clica(ev){if(ev.target===cam){if(E&&pilha[pilha.length-1]===telaEdita)return;return volta();}const b=ev.target.closest('[data-it]');if(!b)return;ev.preventDefault();ev.stopPropagation();const k=b.dataset.it,v=b.dataset.v;
    if(k==='volta')volta();else if(k==='aba'){aba=v;telaLista();}else if(k==='novo')edita(null);else if(k==='edita')edita(L.find(i=>i.slug===b.dataset.s));else if(k==='pega'){const i=todos().find(x=>x.slug===b.dataset.s),cb=esc_.cb;fecha();cb(i);}
    else if(k==='nada')A.toast('Item oficial: já vem pronto na Ficha.','info');else if(k==='salva')salva(b);else if(k==='apaga')apaga(b);
    else{grava();if(k==='modelo')E.icone={a:'#9058e4',b:'#f0b030',...E.icone,m:v};else if(k==='cor')E.icone={m:'pedra',a:'#9058e4',b:'#f0b030',...E.icone,[b.dataset.k]:v};else if(k==='uso')E.uso=v;else if(k==='frase')E.desc=[E.desc.trim(),b.textContent].filter(Boolean).join(' ');const y=$('.modal-body').scrollTop;telaEdita();$('.modal-body').scrollTop=y;}}
  let tl=0;async function digita(ev){const t=ev.target;if(t.id==='itBusca'){q=t.value;$('#itGrade').innerHTML=cartoes();return;}if(!E)return;
    if(t.dataset.cor){E.icone={m:'pedra',a:'#9058e4',b:'#f0b030',...E.icone,[t.dataset.cor]:t.value};modelos();return;}
    if(t.matches('[data-it-arq]')){if(ev.type!=='change'||!t.files?.[0])return;const f=t.files[0];if(f.size>10485760)return A.toast('Imagem de até 10 MB.','error');try{const u=await encolhe(f);grava();E.img=u;E.icone=null;telaEdita();}catch(x){A.toast('Essa imagem não abriu.','error');}return;}
    if(t.dataset.fx){E.fx[t.dataset.fx]=t.value;}if($('#itDesc'))grava();clearTimeout(tl);tl=setTimeout(le,220);}
  function setup(a){A=a;document.addEventListener('click',e=>{const b=e.target.closest?.('[data-itens-abre]');if(b){e.preventDefault();abre();}});}
  root.POKEDEX_ITENS={setup,todos,icone,escolhe,abre,edita,carrega,FRASES};
})(typeof window!=='undefined'?window:globalThis);
