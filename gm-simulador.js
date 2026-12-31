/* =========================================================================
   Pokédex GM — Simulador de batalha
   Abre a batalha da Ficha dentro do GM (../ficha-pokemon/?sim=1), com um
   save separado: nada daqui chega na ficha dos jogadores nem na nuvem.
   Montagem em três partes: seu lado, o confronto e o rival. Pokémon, moves e
   item são escolhidos em janelas com busca. As contas ficam em gm-sim-regras.js.
   window.POKEDEX_SIMULADOR = {abre(src), fecha, revisa(src)}
   ========================================================================= */
(()=>{
  'use strict';
  const R=window.POKEDEX_SIM_REGRAS,{K,ESTILOS,chave,cap}=R,GUARDA='gm-simulador-v2';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const A=()=>window.POKEDEX_GM_API,LT=()=>window.POKEDEX_LEITOR,TT=()=>window.POKEDEX_GM_EDITOR.pecas.TT,RIVAIS=R.RIVAIS.map(([m,L])=>[m,L.slice(0,8).map(r=>r.slug).join()]);
  const ROT={hp:'HP',atk:'Attack',def:'Defense',spa:'Sp. Atk',spd:'Sp. Def',spe:'Speed'};
  const novo=src=>({src,level:50,estilo:'',pts:null,nature:'',ab:0,mv:null,item:''});
  const S={eu:[novo(''),novo('')],foe:[novo('of:garchomp'),novo('of:gardevoir')],dbl:false,junto:true,cena:'standard',clima:'',aba:'time',vez:{eu:0,foe:0}};
  let el=null,quadro=null,abrindo=null,lista=null,rev=0,salvos={};try{salvos=JSON.parse(localStorage.getItem(GUARDA)||'{}')||{};}catch(e){}
  const oficiais=new Map(),MOV=new Map();let TM=R.TIPOS,movs=null;

  /* ---------- quem pode lutar ---------- */
  const app=()=>A().app,todos=()=>A().visible().filter(x=>x.status!=='archived'),formas=()=>A().visibleForms().filter(x=>x.status!=='archived'),megas=()=>(app().gm?app().customMegas:app().publicCustomMegas||[]).filter(x=>x&&x.status!=='archived');
  const abs=x=>(x.abilities||[]).filter(a=>a?.name?.trim()),megaDe=m=>({nome:m.name,tipos:[m.type1,m.type2],baseStats:m.baseStats,abilities:abs(m),arte:m});
  function base(src){
    const [k,id]=[src.slice(0,src.indexOf(':')),src.slice(src.indexOf(':')+1)];
    if(k==='of'){const o=oficiais.get(id),d=o?.dados,l=lista?.find(x=>x[1]===id);return {k,nome:cap(id),slug:id,tipos:d?.tipos||(l?[l[4].slice(0,2),l[4].slice(2)].map(t=>t&&R.TIPOS[Number(t)]):[]),abilities:d?.abilities||[],moves:d?.moves||[],megas:megas().filter(m=>m.parentSlug===id).map(megaDe),baseStats:d?.baseStats||null,arte:{coverUrl:d?.arte||(l?SPR(l[0]):'')},espera:!d&&!o?.erro};}
    if(k==='ed'){const e=app().editor;if(!e)return null;const f=id===''?null:e.forms[+id];return f?deForma(f,e.model):deEspecie(e.model,e.forms);}
    if(k==='sp'){const s=todos().find(x=>x.id===id);return s&&deEspecie(s,formas().filter(f=>f.speciesId===s.id));}
    if(k==='fo'){const f=formas().find(x=>x.id===id);return f&&deForma(f,todos().find(s=>s.id===f.speciesId));}
    if(k==='me'||k==='mg'){const mg=window.POKEDEX_GM_MEGA?.m,m=k==='mg'?mg&&{...mg,artUrl:window.POKEDEX_MEGAS.arte.get(mg.id)||mg.artUrl}:megas().find(x=>x.id===id);if(!m)return null;const o=oficiais.get(m.parentSlug);return {...megaDe(m),k,meu:1,moves:o?.dados?.moves||[],megas:[],golpesDe:m.parentSlug,espera:!o?.dados&&!o?.erro};}
    return null;
  }
  // a forma para onde uma Ability como "ativa sua outra forma" leva: a primeira que não é Mega nem Shiny
  const outraDe=(s,F)=>{const f=F.find(f=>!/mega|primal|shiny|gigantamax/i.test((f.kind||'')+' '+(f.name||''))&&f.status!=='archived');if(!f)return null;const st={};for(const k of K.filter(k=>k!=='hp')){const d=(Number(f.baseStats?.[k])||0)-(Number(s.baseStats?.[k])||0);if(f.baseStats&&d)st[k]=d;}return {nome:f.name,tipos:[f.type1,f.type2],st,arte:f};};
  const deEspecie=(s,F)=>({k:'sp',meu:1,nome:s.name||'Sem nome',tipos:[s.type1,s.type2],baseStats:s.baseStats,abilities:abs(s),moves:(s.moves||[]).filter(m=>m.name),arte:s,megas:F.filter(f=>/mega|primal/i.test(f.kind||'')&&f.status!=='archived').map(f=>({nome:f.name,tipos:[f.type1,f.type2],baseStats:f.baseStats,abilities:abs(f),arte:f})),outra:outraDe(s,F),formas:F.filter(f=>!/mega|primal|shiny|gigantamax/i.test(f.kind||'')&&f.status!=='archived'&&/forma|derrotad/i.test(f.specialRules||'')).map(f=>({f,o:outraDe(s,[{...f,kind:'alternate',name:'Forma'}]),hp:(Number(f.baseStats?.hp)||0)-(Number(s.baseStats?.hp)||0)})).map(({f,o,hp})=>({...o,nome:f.name||'Forma',st:hp>0?{...o.st,hp}:o.st,ability:abs(f)[0],regras:String(f.specialRules).slice(0,900)}))});
  const deForma=(f,s)=>({k:'fo',meu:1,nome:f.name||'Forma',tipos:[f.type1,f.type2],baseStats:f.baseStats,abilities:abs(f),moves:(s?.moves||[]).filter(m=>m.name),arte:f,megas:[]});
  async function foto(x){const u=x?.coverUrl||x?.artUrl||x?.thumbUrl||x?.parentSpriteUrl;if(u)return new URL(u,location.href).href;const id=x?.coverArtId||x?.artId;try{const r=id?await A().assetImage(id,false):'';return /^data:image\/svg/.test(r)?'':r;}catch(e){return '';}}
  const SPR=id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  /* números de todos os moves oficiais, da própria Ficha */
  const golpes=()=>movs||=fetch(LT().FICHA+'assets/ency/dados.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(D=>{TM=D.t;for(const [s,d] of Object.entries(D.m))MOV.set(s,d);return MOV;}).catch(()=>{movs=null;return MOV;});
  /* tipos, atributos, Abilities e o que o Pokémon oficial aprende */
  function carrega(slug){
    if(!slug)return Promise.resolve(null);const v=oficiais.get(slug);if(v&&!v.erro)return v.p;const o={};oficiais.set(slug,o);
    return o.p=Promise.all([fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(slug)}/`).then(r=>{if(!r.ok)throw Error(r.status===404?'Não achei esse Pokémon oficial.':'A PokéAPI não respondeu.');return r.json();}),golpes()]).then(([p])=>{const M={hp:'hp',attack:'atk',defense:'def','special-attack':'spa','special-defense':'spd',speed:'spe'},st={};for(const x of p.stats)if(M[x.stat.name])st[M[x.stat.name]]=x.base_stat;
      return o.dados={tipos:[...p.types].sort((a,b)=>a.slot-b.slot).map(x=>cap(x.type.name)),baseStats:st,abilities:[...p.abilities].sort((a,b)=>a.slot-b.slot).filter((a,i,L)=>L.findIndex(z=>z.ability.name===a.ability.name)===i).map(a=>({name:cap(a.ability.name),text:'',oculta:a.is_hidden})),moves:R.aprende(p,MOV,TM),arte:p.sprites?.other?.['official-artwork']?.front_default||p.sprites?.front_default||''};}).catch(e=>{o.erro=e.message||'Sem internet.';throw e;});
  }
  const pronta=n=>!!window.hhLeitor?.pronta('golpe',n);
  /* os moves escolhidos, já com os dados: dele, da biblioteca do GM ou de qualquer oficial */
  const daLib=()=>(app().moveLibrary||[]).map(m=>({name:m.name,type:m.type,category:m.category,power:m.power,accuracy:m.accuracy,text:m.description||'',learn:'',lib:1}));
  const acha=(b,s)=>b.moves.find(m=>chave(m.name)===s)||daLib().find(m=>chave(m.name)===s)||R.golpeOficial(s,MOV.get(s),TM);
  const sel=(c,b)=>(c.mv||R.escolhe(b,c.level,pronta)).filter(s=>acha(b,s));
  const estilo=(c,b)=>c.estilo||R.estiloDe(b),pts=(c,b)=>c.pts||R.pontos(c.level,estilo(c,b));
  async function ficha(c){
    let b=base(c.src);if(!b)throw Error('Escolha um Pokémon.');const slug=b.k==='of'?b.slug:b.golpesDe;if(slug){try{await carrega(slug);}catch(e){if(b.k==='of')return {especie:b.slug,level:c.level,estilo:estilo(c,b)};}b=base(c.src);}
    const ab=b.abilities[c.ab]||b.abilities[0]||{},L=await Promise.all(sel(c,b).map(async s=>{const m=acha(b,s);if(!m.slug)return m;try{const d=await window.POKEDEX_MOVE_LOOKUP.lookup(s,app().moveLibrary);return {...m,...d,priority:m.priority};}catch(e){return m;}}));
    return {name:b.nome,types:b.tipos.filter(Boolean),baseStats:b.baseStats,level:c.level,estilo:estilo(c,b),pontos:pts(c,b),nature:c.nature,ability:ab.name||'',abilityText:ab.text||'',species:b.slug||b.golpesDe||'',moves:L,img:await foto(b.arte),item:c.item||'',
      outraForma:b.outra?{name:b.outra.nome,types:b.outra.tipos.filter(Boolean),img:await foto(b.outra.arte),st:b.outra.st}:null,
      formas:await Promise.all((b.formas||[]).map(async f=>({name:f.nome,types:f.tipos.filter(Boolean),img:await foto(f.arte),st:f.st,ability:f.ability?.name||'',abilityText:f.ability?.text||'',regras:f.regras}))),
      megas:await Promise.all(b.megas.map(async m=>({name:m.nome,types:m.tipos.filter(Boolean),baseStats:m.baseStats,ability:m.abilities[0]?.name||'',abilityText:m.abilities[0]?.text||'',img:await foto(m.arte)})))};
  }
  /* a montagem de cada Pokémon fica guardada neste navegador */
  function guarda(c){if(!/^(sp|fo|me|of):/.test(c.src))return;const {src,...r}=c;delete salvos[src];salvos[src]=r;const L=Object.keys(salvos);while(L.length>60)delete salvos[L.shift()];try{localStorage.setItem(GUARDA,JSON.stringify(salvos));}catch(e){}}
  function troca(c,src){const g=salvos[src],lv=c.level;Object.assign(c,novo(src),g||{},{src,level:lv});if(g?.pts&&g.level!==lv)c.pts=R.ajusta(g.pts,g.level,lv);}

  /* ---------- a batalha ---------- */
  const janela=()=>quadro?.contentWindow;
  function liga(){
    return abrindo||=new Promise((ok,ko)=>{
      quadro=document.createElement('iframe');quadro.title='Batalha';quadro.src=LT().FICHA+'?sim=1';el.querySelector('.sm-palco').append(quadro);const ini=Date.now();
      const t=setInterval(()=>{let w=null;try{w=quadro.contentWindow;}catch(e){}if(w?.hhSim?.pronto&&w.hhArena?.sim){clearInterval(t);w.hhSim.aoFim=()=>el.classList.remove('lutando');cenas(w);ok(w);}else if(Date.now()-ini>60000){clearInterval(t);quadro.remove();quadro=null;abrindo=null;ko(Error('A batalha não abriu. Confira a internet e tente de novo.'));}},250);
    });
  }
  function cenas(w){const s=el.querySelector('[data-sm-v="cena"]');if(s)s.innerHTML=w.hhSim.cenas().map(c=>`<option value="${esc(c.v)}" ${c.v===S.cena?'selected':''}>${esc(c.n)}</option>`).join('');}
  const aviso=(t,k='')=>{const a=el.querySelector('.sm-aviso');a.textContent=t;a.className='sm-aviso '+k;};
  const lados=()=>S.dbl?[0,1]:[0];
  async function monta(){await liga();const [eu,foe]=await Promise.all(['eu','foe'].map(l=>Promise.all(lados().map(i=>ficha(S[l][i])))));return {eu,foe,dbl:S.dbl,cena:S.cena,clima:S.clima};}
  async function luta(auto){
    try{aviso('Abrindo a batalha…');const o=await monta();el.classList.add('lutando');aviso('');if(!await janela().hhSim.luta({...o,auto}))throw Error('A batalha não começou.');}
    catch(e){el.classList.remove('lutando');console.error(e);aviso(/404|fetch|HTTP/i.test(String(e.message))?'Não achei esse Pokémon oficial. Confira o nome.':e.message||String(e),'ruim');}
  }
  let ocupado=false;
  async function forca(){
    if(ocupado)return;ocupado=true;const box=el.querySelector('.sm-forca');
    try{
      aviso('Preparando as lutas…');await liga();const w=janela(),eu=[await ficha(S.eu[0])],level=eu[0].level,meu=S.foe[0].src,L=[],bst=eu[0].baseStats?R.soma(eu[0].baseStats):540,lista8=RIVAIS.find(r=>bst<=r[0])[1].split(','),alvos=[...(meu&&!lista8.includes(meu.slice(3))?[{nome:base(meu)?.nome,f:()=>ficha(S.foe[0])}]:[]),...lista8.map(r=>({nome:cap(r),f:async()=>({especie:r,level,estilo:'balanced'})}))];
      for(const [i,a] of alvos.entries()){aviso(`Lutando contra ${a.nome}… ${i+1} de ${alvos.length}`);let r=null;try{r=await w.hhSim.varias({eu,foe:[await a.f()],n:40});}catch(e){r={n:0,pct:0,turnos:0,erros:[String(e.message||e)]};}L.push({nome:a.nome,...r});pinta(L);}
      aviso('');
    }catch(e){console.error(e);aviso(e.message||String(e),'ruim');}finally{ocupado=false;}
    function pinta(R){const ok=R.filter(r=>r.n),m=ok.length?Math.round(ok.reduce((a,r)=>a+r.pct,0)/ok.length):0,er=R.flatMap(r=>r.erros||[]),uso={};for(const r of ok)for(const [n,g] of Object.entries(r.golpes))uso[n]=(uso[n]||0)+g.usos;const tot=Object.values(uso).reduce((a,x)=>a+x,0);
      box.innerHTML=`<div class="sm-media"><b>${m}%</b><span>de vitórias em ${ok.reduce((a,r)=>a+r.n,0)} lutas, computador contra computador, todos no mesmo nível</span></div><ul>${R.map(r=>`<li><span>${esc(r.nome)}</span><i><u style="width:${r.pct}%" class="${r.pct>=70?'g':r.pct>=35?'y':'r'}"></u></i><b>${r.n?r.pct+'%':'sem luta'}</b><small>${r.n?`${String(r.turnos).replace('.',',')} turnos${r.e?`, ${r.e} sem vencedor`:''}`:''}</small></li>`).join('')}</ul>${tot?`<p class="sm-uso">${Object.entries(uso).sort((a,b)=>b[1]-a[1]).map(([n,v])=>`${esc(n)} ${Math.round(100*v/tot)}%`).join(' · ')}</p>`:''}${er.length?`<p class="sm-erro">Erros na luta: ${esc([...new Set(er)].join(' · '))}</p>`:'<p class="sm-certo">Nenhum erro nas lutas.</p>'}`;}
  }

  /* ---------- revisão: tudo que está escrito funciona? ---------- */
  function revisa(b){
    const L=window.hhLeitor,out=[],tipos=(b.tipos||[]).filter(Boolean);
    const vê=(tipo,d,dono)=>{
      if(L.pronta(tipo,d.name)){out.push({tipo,dono,nome:d.name,ok:'pronta',nota:'Regra pronta do site.'});return;}
      if(!String(d.text||'').trim()){out.push(tipo==='golpe'?{tipo,dono,nome:d.name,ok:'sim',nota:'Só o dano, sem efeito escrito.'}:{tipo,dono,nome:d.name,ok:'nao',nota:'Sem texto e sem regra pronta: não faz nada na luta.'});return;}
      const r=L.ler(tipo,d),c=LT().conta(r),falhas=[],provas=[];for(const f of r.frases)if(f.regras?.length||f.velha){const p=LT().testa(tipo,d,f,tipos)||[];provas.push(...p);if(p.some(x=>x&&!x.ok))falhas.push(f.txt);}
      const nao=r.frases.filter(f=>f.ok==='nao').map(f=>f.txt),parte=r.frases.filter(f=>f.ok==='parte').map(f=>f.txt),erro=provas.find(p=>p?.erro);
      out.push({tipo,dono,nome:d.name,ok:erro?'erro':!c.n?'conto':nao.length&&!(c.sim+c.parte)?'nao':nao.length||parte.length?'parte':'sim',nota:erro?`Deu erro: ${erro.erro}`:!c.n?'O texto não tem regra de luta.':`${c.sim+c.parte} de ${c.n} ${c.n>1?'frases valem':'frase vale'} na luta.`,nao,parte,falhas,longo:r.limite});
    };
    for(const a of b.abilities)vê('ability',{name:a.name,text:a.text},b.nome);for(const m of b.megas||[])for(const a of m.abilities)vê('ability',{name:a.name,text:a.text},m.nome);
    for(const m of b.moves)vê('golpe',{name:m.name,type:m.type,category:m.category,power:m.power,text:m.text},b.nome);
    const dados=[];if(b.baseStats&&K.some(k=>!(Number(b.baseStats[k])>1)))dados.push('Há Base Stats em 1 ou zerados.');if(!b.abilities.length)dados.push('Sem Ability.');if(!b.moves.length&&!b.golpesDe)dados.push('Sem moves: ele luta com Struggle.');
    for(const m of b.moves){if(!/status/i.test(m.category||'')&&!(Number(m.power)>0)&&!L.pronta('golpe',m.name))dados.push(`${m.name}: move de dano sem Power.`);if(m.type&&!A().TYPES.includes(m.type))dados.push(`${m.name}: tipo ${m.type} não existe.`);}
    return {itens:out,dados};
  }
  async function pintaRev(){
    const box=el.querySelector('.sm-rev'),b=base(S.eu[0].src),v=++rev;if(!b||!b.meu){box.innerHTML='<p class="sm-vazio">Escolha um Pokémon seu para revisar.</p>';return;}
    box.innerHTML='<p class="sm-vazio">Lendo os textos…</p>';try{await LT().carrega();}catch(e){box.innerHTML=`<p class="sm-erro">${esc(e.message)}</p>`;return;}await new Promise(r=>setTimeout(r,20));if(v!==rev)return;
    const r=revisa(b),ic={sim:'✓',pronta:'✓',parte:'~',nao:'✗',erro:'✗',conto:'·'},ord={erro:0,nao:1,parte:2,conto:3,sim:4,pronta:5},L=[...r.itens].sort((a,z)=>ord[a.ok]-ord[z.ok]),bom=L.filter(x=>/sim|pronta/.test(x.ok)).length,quieto=L.filter(x=>x.ok==='pronta'||x.ok==='sim'&&!x.falhas?.length),fala=L.filter(x=>!quieto.includes(x));
    box.innerHTML=`<div class="sm-media"><b>${bom}/${L.length}</b><span>${L.length?'Abilities e moves funcionam por inteiro':'Nada para revisar'}</span></div>${r.dados.map(x=>`<p class="sm-erro">${esc(x)}</p>`).join('')}<ul class="sm-itens">${fala.map(x=>`<li class="${x.ok}"><i>${ic[x.ok]}</i><div><b>${esc(x.nome)}</b><small>${x.tipo==='golpe'?'Move':'Ability'}${x.dono!==b.nome?` de ${esc(x.dono)}`:''}. ${esc(x.nota)}</small>${(x.nao||[]).map(t=>`<p><em>Não vale:</em> ${esc(t)}</p>`).join('')}${(x.parte||[]).map(t=>`<p><em>Em parte:</em> ${esc(t)}</p>`).join('')}${(x.falhas||[]).map(t=>`<p><em>Sem diferença no teste rápido:</em> ${esc(t)}</p>`).join('')}${x.longo?'<p><em>Texto com mais de 900 letras.</em></p>':''}</div></li>`).join('')}</ul>${quieto.length?`<details><summary>${quieto.length} sem problema</summary><ul class="sm-itens">${quieto.map(x=>`<li class="sim"><i>✓</i><div><b>${esc(x.nome)}</b><small>${esc(x.nota)}</small></div></li>`).join('')}</ul></details>`:''}`;
  }

  /* ---------- tela ---------- */
  const gema=t=>t?`<i class="gema ${esc(String(t).toLowerCase())}" title="${esc(t)}"></i>`:'',pil=L=>L.filter(Boolean).map(t=>`<span class="type ${esc(t.toLowerCase())}">${esc(t)}</span>`).join('');
  const de=(l,i)=>`data-l="${l}" data-i="${i}"`,vs=(m,o)=>!o||/status/i.test(m.category)||!o.tipos.length?null:R.mult(TT(),m.type,o.tipos),xis=v=>v==null||v===1?'':`<em class="x ${v>1?'bom':v?'mau':'zero'}">×${v===.5?'½':v===.25?'¼':v}</em>`;
  const rival=(l,i)=>base(S[l==='eu'?'foe':'eu'][S.dbl?i:0].src||'x:');
  function linhas(l,i){const c=S[l][i],b=base(c.src),p=pts(c,b),f=R.finais(b.baseStats,p,c.nature,c.level),t=R.teto(c.level);
    return K.map(k=>`<div class="sm-st s-${k}" style="--v:${t?100*p[k]/t:0}%"><label>${ROT[k]}</label><input type="range" min="0" max="${t}" value="${p[k]}" ${de(l,i)} data-c="pt" data-k="${k}" aria-label="Pontos em ${ROT[k]}" ${t?'':'disabled'}><small>+${p[k]}${c.nature===k?`<i>+${c.level}</i>`:''}</small><b>${b.baseStats?f[k]:'—'}</b></div>`).join('');}
  const sobra=c=>{const b=base(c.src),n=R.total(c.level)-R.soma(pts(c,b));return n>0?`<span class="sm-sobra tem">Sobram ${n} pontos</span>`:`<span class="sm-sobra">${R.total(c.level)?'Pontos todos usados':'Pontos a partir do nível 6'}</span>`;};
  function slots(l,i){const c=S[l][i],b=base(c.src),L=sel(c,b),o=rival(l,i);return `${L.map(s=>{const m=acha(b,s);return `<button type="button" class="sm-mv" data-sm="moves" ${de(l,i)} title="Trocar moves">${gema(m.type)}<span><b>${esc(m.name)}</b><small>${/status/i.test(m.category)?'Status':`${/special/i.test(m.category)?'Especial':'Físico'} · ${m.power||'—'}`}</small></span>${xis(vs(m,o))}</button>`;}).join('')}${L.length<5?`<button type="button" class="sm-mv vazio" data-sm="moves" ${de(l,i)}><i>+</i><span><b>${L.length?'Mais um':'Escolher moves'}</b></span></button>`:''}`;}
  function cartao(l){
    const i=S.dbl?S.vez[l]:0,c=S[l][i],b=c.src&&base(c.src),P=de(l,i),erro=b?.k==='of'&&oficiais.get(b.slug)?.erro;
    if(!b)return `<section class="sm-carta"><header><b>${l==='eu'?'Seu lado':'Rival'}</b></header><button type="button" class="sm-quem" data-sm="quem" ${P}><span class="sm-foto"></span><span><b>Escolher Pokémon</b></span></button></section>`;
    const L=b.abilities;return `<section class="sm-carta ${l}"><header><b>${l==='eu'?'Seu lado':'Rival'}</b>${S.dbl?`<div class="ed-seg">${[0,1].map(j=>`<button type="button" data-sm="vez" data-l="${l}" data-i="${j}" class="${j===i?'on':''}" aria-pressed="${j===i}">${esc(base(S[l][j].src||'x:')?.nome||j+1)}</button>`).join('')}</div>`:''}</header>
      <button type="button" class="sm-quem" data-sm="quem" ${P}><span class="sm-foto" data-foto="${l}${i}"></span><span><b>${esc(b.nome)}</b><span class="types">${pil(b.tipos)}</span><small>${b.baseStats?`BST ${R.soma(b.baseStats)}`:b.espera?'Carregando…':''}</small></span><em>Trocar</em></button>
      ${erro?`<p class="sm-erro">${esc(erro)}</p>`:''}${l==='foe'?`<div class="sm-sorte"><span>Sortear um rival</span>${[['facil','Fácil'],['igual','Parelho'],['dificil','Difícil']].map(([k,t])=>`<button type="button" data-sm="sorte" data-v="${k}" ${P}>${t}</button>`).join('')}</div>`:''}
      <div class="sm-bloco"><h3>Nível</h3><div class="sm-nivel"><input type="number" min="1" max="100" inputmode="numeric" ${P} data-c="level" value="${c.level}" aria-label="Nível"><input type="range" min="1" max="100" ${P} data-c="level" value="${c.level}" style="--v:${c.level}%" aria-label="Nível, barra"><div class="ev-chips">${[10,25,50,75,100].map(n=>`<button type="button" data-sm="nivel" data-v="${n}" ${P} class="${c.level===n?'on':''}">${n}</button>`).join('')}</div></div></div>
      <div class="sm-bloco"><h3>Pontos</h3><div class="ev-chips sm-est">${Object.entries(ESTILOS).map(([k,[n]])=>`<button type="button" data-sm="estilo" data-v="${k}" ${P} class="${!c.pts&&estilo(c,b)===k?'on':''}">${n}</button>`).join('')}</div><div class="sm-sts" data-sts="${l}${i}">${linhas(l,i)}</div><div class="sm-rod"><span data-sobra="${l}${i}">${sobra(c)}</span><label>Nature<select ${P} data-c="nature"><option value="">Neutra</option>${K.map(k=>`<option value="${k}" ${c.nature===k?'selected':''}>+${c.level} ${ROT[k]}</option>`).join('')}</select></label></div></div>
      <div class="sm-bloco"><h3>Moves <button type="button" class="sm-link" data-sm="auto" ${P} ${c.mv?'':'disabled'}>Escolher por mim</button></h3><div class="sm-mvs">${b.espera?'<p class="sm-nota">Carregando os moves…</p>':slots(l,i)}</div></div>
      <div class="sm-dois"><label>Ability<select ${P} data-c="ab">${L.map((a,j)=>`<option value="${j}" ${j===+c.ab?'selected':''}>${esc(a.name)}${a.oculta?' (oculta)':''}</option>`).join('')||'<option>Sem Ability</option>'}</select></label><div><span>Item</span><button type="button" class="sm-item" data-sm="item" ${P}>${esc(c.item||'Nenhum')}</button></div></div>
      ${b.megas.length?`<p class="sm-nota">Pode mega evoluir na luta: ${b.megas.map(m=>esc(m.nome)).join(', ')}.</p>`:''}</section>`;
  }
  /* o confronto: atributos finais frente a frente e o que cada move causa */
  function confronto(){
    const i=S.dbl?0:0,a=S.eu[i],z=S.foe[i],x=base(a.src||'x:'),y=base(z.src||'x:');if(!x||!y)return '';const ok=x.baseStats&&y.baseStats,f=ok&&R.finais(x.baseStats,pts(a,x),a.nature,a.level),g=ok&&R.finais(y.baseStats,pts(z,y),z.nature,z.level),mx=ok?Math.max(...K.map(k=>Math.max(f[k],g[k]))):1;
    const melhor=(c,b,o)=>{const L=sel(c,b).map(s=>acha(b,s)).map(m=>[m,vs(m,o)]).filter(q=>q[1]!=null&&q[0].power).sort((p,q)=>q[1]*q[0].power*(b.tipos.includes(q[0].type)?1.5:1)-p[1]*p[0].power*(b.tipos.includes(p[0].type)?1.5:1));return L[0];},ma=ok&&melhor(a,x,y),mb=ok&&melhor(z,y,x);
    const fala=(q,b)=>q?`<li>${gema(q[0].type)}<span><b>${esc(b.nome)}</b> bate melhor com ${esc(q[0].name)}</span>${xis(q[1])||'<em class="x">×1</em>'}</li>`:'';
    return `<div class="sm-duo"><span class="sm-foto g" data-foto="eu${i}"></span><b>VS</b><span class="sm-foto g" data-foto="foe${i}"></span></div>${ok?`<div class="sm-cmp">${K.map(k=>`<div class="s-${k}"><b class="${f[k]>g[k]?'v':''}">${f[k]}</b><i><u style="width:${100*f[k]/mx}%"></u></i><span>${ROT[k]}</span><i><u style="width:${100*g[k]/mx}%"></u></i><b class="${g[k]>f[k]?'v':''}">${g[k]}</b></div>`).join('')}</div><ul class="sm-falas"><li><i class="ei e8"></i><span>${f.spe===g.spe?'Mesma Speed: a ordem é sorteada':`<b>${esc((f.spe>g.spe?x:y).nome)}</b> age primeiro`}</span></li>${fala(ma,x)}${fala(mb,y)}</ul>`:'<p class="sm-nota">Carregando…</p>'}`;
  }
  let q=0;const depois=()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>{const m=el.querySelector('.sm-meio');if(m){m.innerHTML=confronto();fotos(m);}});};
  function fotos(box){for(const d of box.querySelectorAll('[data-foto]')){const l=d.dataset.foto.slice(0,-1),b=base(S[l][+d.dataset.foto.slice(-1)].src||'x:');if(b)foto(b.arte).then(u=>{if(u&&d.isConnected)d.style.backgroundImage=`url("${u}")`;});}}
  function pintaTime(){
    const g=el.querySelector('.sm-time'),y=el.querySelector('.sm-lado').scrollTop;for(const l of ['eu','foe']){const d=g.querySelector('.sm-col.'+l);d.innerHTML=cartao(l);fotos(d);}el.querySelector('.sm-lado').scrollTop=y;depois();
    for(const l of ['eu','foe'])for(const i of lados()){const c=S[l][i],b=base(c.src||'x:');if(b?.espera){const s=b.k==='of'?b.slug:b.golpesDe,j=!oficiais.has(s);const p=carrega(s);if(j)p.then(pintaTime).catch(pintaTime);}}
  }
  const mudou=(c,tudo=true)=>{guarda(c);tudo?pintaTime():depois();};
  function nivel(c,v){const n=Math.max(1,Math.min(100,Math.round(Number(v)||1)));for(const x of S.junto?[...S.eu,...S.foe]:[c]){if(x.pts)x.pts=R.ajusta(x.pts,x.level,n);x.level=n;guarda(x);}}

  /* ---------- janelas de escolha ---------- */
  let cam=null,J=null;
  function camada(titulo,sub,corpo,pe=''){if(!cam){cam=document.createElement('div');cam.id='smCamada';cam.className='gm-camada';document.body.append(cam);cam.addEventListener('click',toca);cam.addEventListener('input',e=>{if(e.target.id==='sjBusca'){J.q=e.target.value;J.n=90;J.lista();}});cam.addEventListener('change',e=>{if(e.target.id==='sjOrdem'){J.ordem=e.target.value;J.lista();}});}
    cam.hidden=false;cam.innerHTML=`<div class="modal ed-jan larga" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="modal-head"><div><h2>${esc(titulo)}</h2><p>${esc(sub)}</p></div><button type="button" class="icon-btn" data-sj="fecha" aria-label="Fechar">✕</button></div><div class="modal-body">${corpo}</div>${pe?`<div class="modal-foot">${pe}</div>`:''}</div>`;if(innerWidth>780)cam.querySelector('#sjBusca')?.focus();}
  const some=()=>{if(cam){cam.hidden=true;cam.innerHTML='';}J=null;};
  const seg=(k,O,v)=>`<div class="ed-seg" role="group">${O.map(([a,t])=>`<button type="button" data-sj="${k}" data-v="${a}" class="${a===v?'on':''}" aria-pressed="${a===v}">${t}</button>`).join('')}</div>`;
  const filtroTipo=()=>`<div class="sj-tipos" role="group" aria-label="Filtrar por tipo">${R.TIPOS.map(t=>`<button type="button" data-sj="tipo" data-v="${t}" title="${t}" aria-label="${t}">${gema(t)}</button>`).join('')}</div>`;
  const marca=()=>cam.querySelectorAll('[data-sj=tipo]').forEach(b=>{b.classList.toggle('on',b.dataset.v===J.tipo);b.setAttribute('aria-pressed',b.dataset.v===J.tipo);});
  function quem(l,i){
    const e=app().editor,ab=S[l][i].src,tem=e||window.POKEDEX_GM_MEGA?.m;J={k:'quem',l,i,q:'',n:90,tipo:'',aba:l==='foe'||/^of:/.test(ab)?'of':/^(fo|me):/.test(ab)?'megas':'meus',lista(){
      const n=chave(J.q),s=(...t)=>!n||t.some(x=>chave(x).includes(n)),T=(...t)=>!J.tipo||t.includes(J.tipo);let L=[];
      if(J.aba==='of')L=(lista||[]).filter(x=>(x[3]||n)&&(/^\d+$/.test(n)?String(x[2])===String(Number(n)):s(x[1]))).map(x=>({src:'of:'+x[1],nome:cap(x[1]),tipos:[x[4].slice(0,2),x[4].slice(2)].filter(Boolean).map(t=>R.TIPOS[+t]),img:SPR(x[0]),px:1,sub:'#'+x[2]})).filter(x=>T(...x.tipos));
      else if(J.aba==='meus')L=todos().filter(x=>s(x.name)&&T(x.type1,x.type2)).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>({src:'sp:'+x.id,nome:x.name,tipos:[x.type1,x.type2],arte:x,sub:'BST '+R.soma(x.baseStats)}));
      else if(J.aba==='megas')L=[...formas().map(x=>({src:'fo:'+x.id,nome:x.name,x})),...megas().map(x=>({src:'me:'+x.id,nome:x.name,x}))].filter(o=>s(o.nome)&&T(o.x.type1,o.x.type2)).sort((a,b)=>a.nome.localeCompare(b.nome)).map(o=>({...o,tipos:[o.x.type1,o.x.type2],arte:o.x,sub:'BST '+R.soma(o.x.baseStats)}));
      else L=e?[{src:'ed:',nome:e.model.name||'Sem nome',tipos:[e.model.type1,e.model.type2],arte:e.model,sub:'Sem salvar'},...e.forms.map((f,j)=>({src:'ed:'+j,nome:f.name||'Forma',tipos:[f.type1,f.type2],arte:f,sub:'Sem salvar'}))]:[{src:'mg:',nome:tem.name,tipos:[tem.type1,tem.type2],arte:base('mg:').arte,sub:'Sem salvar'}];
      if(n)L.sort((a,b)=>chave(b.nome).startsWith(n)-chave(a.nome).startsWith(n));const g=cam.querySelector('#sjGrade');g.innerHTML=(L.slice(0,J.n).map((x,j)=>`<button type="button" class="it-c mg-c ${x.px?'':'grande'}${x.src===S[l][i].src?' ja':''}" data-sj="pega" data-v="${esc(x.src)}"><span>${x.img?`<img src="${x.img}" alt="" loading="lazy">`:`<img data-a="${j}" alt="">`}</span><b>${esc(x.nome)}</b><small class="ev-tipos">${x.tipos.map(gema).join('')}</small><small>${esc(x.sub)}</small></button>`).join('')||'<p class="ev-vazio">Nenhum Pokémon com esse filtro.</p>')+(L.length>J.n?'<button type="button" class="btn mg-mais" data-sj="mais">Mostrar mais</button>':'');
      for(const im of g.querySelectorAll('[data-a]'))foto(L[+im.dataset.a].arte).then(u=>{u?im.src=u:im.remove();});marca();
    }};
    const abre=()=>{camada(l==='eu'?'Seu Pokémon':'Pokémon rival','Toque para escolher',`<div class="sj-topo">${seg('aba',[['of','Oficiais'],['meus','Meus Pokémon'],['megas','Megas e formas'],...(tem?[['ed','No editor']]:[])],J.aba)}<input id="sjBusca" type="search" placeholder="Nome ou número" value="${esc(J.q)}" autocomplete="off" aria-label="Buscar">${filtroTipo()}</div><div class="it-grade" id="sjGrade"></div>`);J.lista();};J.abre=abre;abre();
  }
  function moves(l,i){
    const c=S[l][i],o=rival(l,i);J={k:'moves',l,i,q:'',n:90,tipo:'',cat:'',aba:'dele',ordem:'power',lista(){
      const b=base(c.src),E=sel(c,b),n=chave(J.q),D=new Set(b.moves.map(m=>chave(m.name)));let L=J.aba==='dele'?b.moves:[...daLib(),...[...MOV.keys()].filter(s=>!/--|^(shadow|max|g-max)-/.test(s)&&(MOV.get(s)[4]!==1||/^(sketch|revival-blessing)$/.test(s))).map(s=>R.golpeOficial(s,MOV.get(s),TM))];
      const vi=new Set();L=L.filter(m=>{const s=chave(m.name);if(vi.has(s))return false;vi.add(s);return (!n||s.includes(n))&&(!J.tipo||m.type===J.tipo)&&(!J.cat||m.category===J.cat);});
      const W={power:(x,y)=>(y.power||0)-(x.power||0),nivel:(x,y)=>(R.nivelDe(x)||999)-(R.nivelDe(y)||999),nome:(x,y)=>x.name.localeCompare(y.name)};L=[...L].sort((x,y)=>W[J.ordem](x,y)||x.name.localeCompare(y.name));
      cam.querySelector('#sjSel').innerHTML=E.map(s=>{const m=acha(b,s);return `<button type="button" data-sj="move" data-v="${esc(s)}" title="Tirar ${esc(m.name)}">${gema(m.type)}<b>${esc(m.name)}</b><i>✕</i></button>`;}).join('')+Array.from({length:5-E.length},()=>'<span>Vazio</span>').join('');
      cam.querySelector('#sjGrade').innerHTML=(L.slice(0,J.n).map(m=>{const s=chave(m.name),on=E.includes(s),lv=R.nivelDe(m),st=/status/i.test(m.category);return `<button type="button" class="sj-mv${on?' on':''}" aria-pressed="${on}" data-sj="move" data-v="${esc(s)}">${gema(m.type)}<span><b>${esc(m.name)}</b><small>${st?'Status':/special/i.test(m.category)?'Especial':'Físico'}${m.accuracy==null?'':` · ${m.accuracy}%`}${m.learn&&J.aba==='dele'?` · ${esc(m.learn.length>14?'TM/Egg':m.learn)}`:''}</small></span><strong>${st?'—':m.power||'?'}</strong><span class="sj-tags">${!st&&b.tipos.includes(m.type)?'<em>STAB</em>':''}${xis(vs(m,o))}${lv>c.level?`<em class="alto">Acima do nível</em>`:''}${J.aba==='todos'&&!D.has(s)?'<em class="fora">Não aprende</em>':''}</span></button>`;}).join('')||`<p class="ev-vazio">${b.espera?'Carregando os moves…':b.moves.length||J.aba==='todos'?'Nenhum move com esse filtro.':'Este Pokémon não tem moves cadastrados. Use a aba Qualquer move.'}</p>`)+(L.length>J.n?'<button type="button" class="btn mg-mais" data-sj="mais">Mostrar mais</button>':'');marca();
    }};
    const b=base(c.src);if(!b.moves.length&&!b.espera)J.aba='todos';J.abre=()=>{const y=cam?.querySelector('.modal-body')?.scrollTop||0;camada(`Moves de ${b.nome}`,'Até cinco',`<div class="sj-sel" id="sjSel"></div><div class="sj-topo">${seg('aba',[['dele','Os que aprende'],['todos','Qualquer move']],J.aba)}<input id="sjBusca" type="search" placeholder="Buscar move" value="${esc(J.q)}" autocomplete="off" aria-label="Buscar move">${filtroTipo()}<div class="sj-fil">${seg('cat',[['','Todos'],['Physical','Físico'],['Special','Especial'],['Status','Status']],J.cat)}<select id="sjOrdem" aria-label="Ordem">${[['power','Mais fortes'],['nivel','Por nível'],['nome','Por nome']].map(([k,t])=>`<option value="${k}" ${J.ordem===k?'selected':''}>${t}</option>`).join('')}</select></div></div><div class="sj-lista" id="sjGrade"></div>`,'<button type="button" class="btn" data-sj="auto">Escolher por mim</button><button type="button" class="btn btn-primary" data-sj="fecha">Pronto</button>');J.lista();cam.querySelector('.modal-body').scrollTop=y;};J.abre();
    golpes().then(()=>J?.k==='moves'&&J.lista());const s=b.k==='of'?b.slug:b.golpesDe;if(s)carrega(s).then(()=>J?.k==='moves'&&J.lista()).catch(()=>{});
  }
  let itens=null;const POP='leftovers,life-orb,choice-band,choice-specs,choice-scarf,focus-sash,assault-vest,rocky-helmet,sitrus-berry,lum-berry,weakness-policy,expert-belt,eviolite,heavy-duty-boots,black-sludge,air-balloon,flame-orb,toxic-orb,shell-bell,quick-claw'.split(',');
  async function item(l,i){
    const c=S[l][i];J={k:'item',l,i,q:'',n:60,lista(){const n=chave(J.q),L=(itens||[]).filter(x=>!n||chave(x.nome).includes(n)||chave(x.desc).includes(n));cam.querySelector('#sjGrade').innerHTML=`<button type="button" class="sj-it${c.item?'':' on'}" data-sj="item" data-v=""><i class="ei e7"></i><span><b>Nenhum</b></span></button>`+(itens?L.slice(0,J.n).map(x=>`<button type="button" class="sj-it${c.item===x.nome?' on':''}" data-sj="item" data-v="${esc(x.nome)}"><img src="${esc(x.img)}" alt="" loading="lazy"><span><b>${esc(x.nome)}</b><small>${esc(x.desc)}</small></span></button>`).join('')+(L.length>J.n?'<button type="button" class="btn mg-mais" data-sj="mais">Mostrar mais</button>':''):'<p class="ev-vazio">Abrindo a lista…</p>');}};
    J.abre=()=>{camada('Item segurado',`Para ${base(c.src).nome}`,`<div class="sj-topo um"><input id="sjBusca" type="search" placeholder="Nome ou efeito" autocomplete="off" aria-label="Buscar item"></div><div class="sj-itens" id="sjGrade"></div>`);J.lista();};J.abre();
    if(!itens)try{await liga();const F=LT().FICHA;itens=(janela().hhSim.itens?.()||[]).map(x=>({...x,img:/^(data:|https?:)/.test(x.img)?x.img:F+x.img})).sort((a,b)=>(POP.indexOf(a.slug)+1||99)-(POP.indexOf(b.slug)+1||99)||a.nome.localeCompare(b.nome));if(J?.k==='item')J.lista();}catch(e){aviso(e.message,'ruim');}
  }
  function toca(e){
    if(e.target===cam)return some();const b=e.target.closest('[data-sj]');if(!b||!J)return;const k=b.dataset.sj,v=b.dataset.v,c=S[J.l][J.i];
    if(k==='fecha')some();else if(k==='mais'){J.n+=150;J.lista();}else if(k==='tipo'){J.tipo=J.tipo===v?'':v;J.n=90;J.lista();}else if(k==='aba'){J.aba=v;J.n=90;J.abre();}else if(k==='cat'){J.cat=v;J.abre();}
    else if(k==='pega'){const l=J.l;some();troca(c,v);if(l==='eu')el.querySelector('.sm-forca').innerHTML='';pintaTime();}
    else if(k==='item'){c.item=v;some();mudou(c);}
    else if(k==='auto'){c.mv=null;J.lista();mudou(c);}
    else if(k==='move'){const L=sel(c,base(c.src));if(L.includes(v))c.mv=L.filter(x=>x!==v);else if(L.length>=5)return A().toast?.('Já tem cinco. Tire um primeiro.','warning');else c.mv=[...L,v];const y=cam.querySelector('.modal-body').scrollTop;J.lista();cam.querySelector('.modal-body').scrollTop=y;mudou(c);}
  }

  function cria(){
    el=document.createElement('section');el.id='gmSim';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Simulador de batalha');
    el.innerHTML=`<header class="sm-topo"><button type="button" class="btn" data-sm="volta">← Voltar</button><h2>Simulador</h2><nav class="sm-abas">${[['time','Luta'],['forca','Força'],['rev','Revisão']].map(([k,n])=>`<button type="button" data-sm="aba" data-v="${k}">${n}</button>`).join('')}</nav><button type="button" class="btn sm-monta" data-sm="monta">Montar</button></header>
      <div class="sm-lado"><div data-aba="time"><div class="sm-ops"><label class="it-chk"><input type="checkbox" data-sm-v="junto" checked> Mesmo nível para todos</label><label class="it-chk"><input type="checkbox" data-sm-v="dbl"> Dupla</label><label>Cenário<select data-sm-v="cena"><option value="standard">Padrão</option></select></label><label>Clima<select data-sm-v="clima"><option value="">Nenhum</option><option value="rain">Chuva</option><option value="sun">Sol forte</option><option value="sand">Areia</option><option value="snow">Neve</option></select></label><button type="button" class="btn btn-sm" data-sm="inverte">⇄ Inverter lados</button></div><div class="sm-time"><div class="sm-col eu"></div><div class="sm-meio"></div><div class="sm-col foe"></div></div></div>
        <div class="sm-pagina" data-aba="forca" hidden><p class="sm-nota">40 lutas sem tela contra cada um de 8 oficiais com BST parecido, e contra o rival escolhido. O computador joga dos dois lados: vale como medida, não como sentença.</p><button type="button" class="btn btn-primary" data-sm="forca">Medir força</button><div class="sm-forca"></div></div>
        <div class="sm-pagina" data-aba="rev" hidden><p class="sm-nota">Lê cada Ability e move, testa numa luta curta e mostra o que não funciona.</p><div class="sm-rev"></div></div></div>
      <div class="sm-palco"></div>
      <footer class="sm-pe"><p class="sm-aviso" role="status"></p><button type="button" class="btn btn-outline" data-sm="assiste">▶ Assistir</button><button type="button" class="btn btn-primary" data-sm="luta"><i class="nv sim mini" aria-hidden="true"></i>Lutar</button></footer>`;
    document.body.append(el);
    fetch(LT().FICHA+'assets/pokemon-list.json').then(r=>r.json()).then(L=>{lista=L.filter(x=>!/-(gmax|eternamax|totem.*|starter)$/.test(x[1])).sort((a,b)=>b[3]-a[3]||a[2]-b[2]||a[0]-b[0]);pintaTime();if(J?.k==='quem')J.lista();}).catch(()=>{});golpes().then(pintaTime);
    el.addEventListener('click',e=>{const b=e.target.closest('[data-sm]');if(!b)return;const k=b.dataset.sm,l=b.dataset.l,i=+b.dataset.i,c=l&&S[l][i],v=b.dataset.v;
      if(k==='volta')fecha();else if(k==='monta')el.classList.remove('lutando');else if(k==='luta')luta(false);else if(k==='assiste')luta(true);else if(k==='forca')forca();else if(k==='aba')aba(v);
      else if(k==='quem')quem(l,i);else if(k==='moves')moves(l,i);else if(k==='item')item(l,i);else if(k==='vez'){S.vez[l]=i;pintaTime();}
      else if(k==='nivel'){nivel(c,v);pintaTime();}else if(k==='estilo'){c.estilo=v;c.pts=null;mudou(c);}else if(k==='auto'){c.mv=null;mudou(c);}
      else if(k==='inverte'){[S.eu,S.foe]=[S.foe,S.eu];pintaTime();}
      else if(k==='sorte'){const eu=base(S.eu[S.dbl?i:0].src),r=R.sorteia(TT(),eu.tipos,eu.baseStats?R.soma(eu.baseStats):540,v,c.src.slice(3));troca(c,'of:'+r.slug);pintaTime();}});
    el.addEventListener('input',e=>{const t=e.target,k=t.dataset.c;if(!k||t.type!=='range')return;const l=t.dataset.l,i=+t.dataset.i,c=S[l][i],b=base(c.src);
      if(k==='pt'){c.pts=R.poe(pts(c,b),t.dataset.k,t.value,c.level);const f=R.finais(b.baseStats,c.pts,c.nature,c.level),h=t.closest('.sm-st'),n=t.dataset.k,m=R.teto(c.level);t.value=c.pts[n];h.style.setProperty('--v',100*c.pts[n]/m+'%');h.querySelector('small').firstChild.textContent='+'+c.pts[n];h.querySelector('b').textContent=b.baseStats?f[n]:'—';el.querySelector(`[data-sobra="${l}${i}"]`).innerHTML=sobra(c);t.closest('.sm-bloco').querySelectorAll('.sm-est .on').forEach(x=>x.classList.remove('on'));mudou(c,false);}
      else if(k==='level'){t.style.setProperty('--v',t.value+'%');t.previousElementSibling.value=t.value;}});
    el.addEventListener('change',e=>{
      const t=e.target,v=t.dataset.smV;if(v){S[v]=t.type==='checkbox'?t.checked:t.value;if(v==='dbl')S.vez={eu:0,foe:0};if(v==='junto'&&t.checked)nivel(S.eu[0],S.eu[0].level);if(/dbl|junto/.test(v))pintaTime();return;}
      const k=t.dataset.c;if(!k||k==='pt')return;const c=S[t.dataset.l][+t.dataset.i];if(k==='level')nivel(c,t.value);else c[k]=k==='ab'?+t.value:t.value;mudou(c);
    });
  }
  function aba(k){S.aba=k;el.querySelectorAll('[data-aba]').forEach(x=>x.hidden=x.dataset.aba!==k);el.querySelectorAll('[data-sm="aba"]').forEach(x=>x.classList.toggle('on',x.dataset.v===k));el.classList.remove('lutando');if(k==='rev')pintaRev();}
  function abre(src,onde){
    if(!el)cria();if(src)troca(S.eu[0],src);const T=todos();for(const i of [0,1])if(!S.eu[i].src||!base(S.eu[i].src))troca(S.eu[i],T[i]?'sp:'+T[i].id:['of:lucario','of:gengar'][i]);
    for(const c of S.foe)if(!base(c.src))troca(c,'of:garchomp');el.hidden=false;document.body.classList.add('gm-sim-aberto');el.classList.remove('lutando');aviso('');pintaTime();aba(onde||'time');LT().carrega().then(pintaTime).catch(()=>{});liga().catch(e=>aviso(e.message,'ruim'));
  }
  function fecha(){some();try{janela()?.hhSim?.fecha();}catch(e){}el.hidden=true;el.classList.remove('lutando');document.body.classList.remove('gm-sim-aberto');}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el&&!el.hidden){e.stopImmediatePropagation();J?some():fecha();}},true);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-sim-abre]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();abre(b.dataset.simAbre||'',b.dataset.simAba);},true);
  window.POKEDEX_SIMULADOR={abre,fecha,revisa:src=>revisa(base(src)),get janela(){return janela();},S};
})();
