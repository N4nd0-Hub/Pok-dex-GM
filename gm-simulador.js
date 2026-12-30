/* =========================================================================
   Pokédex GM — Simulador de Fakemon
   Abre a batalha da Ficha dentro do GM (../ficha-pokemon/?sim=1), com um
   save separado: nada daqui chega na ficha dos jogadores nem na nuvem.
   window.POKEDEX_SIMULADOR = {abre(src), fecha, revisa(mon)}
   ========================================================================= */
(()=>{
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const A=()=>window.POKEDEX_GM_API,LT=()=>window.POKEDEX_LEITOR,K=['hp','atk','def','spa','spd','spe'];
  const ESTILOS={balanced:'Equilibrado',attacker:'Atacante físico',special:'Atacante especial',speedy:'Veloz',tank:'Tanque',bruiser:'Brutamontes'};
  const RIVAIS=[[360,'eevee,pikachu,gible,growlithe,houndour,machop,larvitar,staryu'],[455,'ivysaur,charmeleon,wartortle,haunter,gabite,kadabra,pupitar,machoke'],[565,'lucario,gengar,gardevoir,scizor,milotic,snorlax,arcanine,starmie'],[9999,'garchomp,tyranitar,metagross,dragonite,salamence,hydreigon,goodra,kommo-o']];
  const cap=s=>String(s||'').split('-').map(w=>w?w[0].toUpperCase()+w.slice(1):'').join(' ');
  const S={eu:[{src:'',level:50,estilo:'',ab:0,mv:null,item:''},{src:'',level:50,estilo:'',ab:0,mv:null,item:''}],foe:[{src:'of:garchomp',level:50,estilo:'',ab:0,mv:null,item:''},{src:'of:gardevoir',level:50,estilo:'',ab:0,mv:null,item:''}],dbl:false,cena:'standard',clima:'',aba:'time'};
  let el=null,quadro=null,abrindo=null,lista=null,rev=0;

  /* ---------- quem pode lutar ---------- */
  const app=()=>A().app,todos=()=>A().visible().filter(x=>x.status!=='archived'),formas=()=>A().visibleForms().filter(x=>x.status!=='archived'),megas=()=>(app().gm?app().customMegas:app().publicCustomMegas||[]).filter(x=>x&&x.status!=='archived');
  const nivelDe=m=>{const n=/(?:lv\.?|n[ií]vel)\s*(\d+)/i.exec(m.learn||'');return n?Number(n[1]):0;};
  const abs=x=>(x.abilities||[]).filter(a=>a?.name?.trim());
  function base(src){
    const [k,id]=[src.slice(0,src.indexOf(':')),src.slice(src.indexOf(':')+1)];
    if(k==='of')return {k,nome:cap(id),slug:id,abilities:[],moves:[],megas:[],baseStats:null};
    if(k==='ed'){const e=app().editor;if(!e)return null;const f=id===''?null:e.forms[+id];return f?deForma(f,e.model):deEspecie(e.model,e.forms);}
    if(k==='sp'){const s=todos().find(x=>x.id===id);return s&&deEspecie(s,formas().filter(f=>f.speciesId===s.id));}
    if(k==='fo'){const f=formas().find(x=>x.id===id);return f&&deForma(f,todos().find(s=>s.id===f.speciesId));}
    if(k==='me'||k==='mg'){const mg=window.POKEDEX_GM_MEGA?.m,m=k==='mg'?mg&&{...mg,artUrl:window.POKEDEX_MEGAS.arte.get(mg.id)||mg.artUrl}:megas().find(x=>x.id===id);return m&&{k,nome:m.name,tipos:[m.type1,m.type2],baseStats:m.baseStats,abilities:abs(m),moves:[],megas:[],arte:m,golpesDe:m.parentSlug};}
    return null;
  }
  // a forma para onde uma Ability como "ativa sua outra forma" leva: a primeira que não é Mega nem Shiny
  const outraDe=(s,F)=>{const f=F.find(f=>!/mega|primal|shiny|gigantamax/i.test((f.kind||'')+' '+(f.name||''))&&f.status!=='archived');if(!f)return null;const st={};for(const k of K.filter(k=>k!=='hp')){const d=(Number(f.baseStats?.[k])||0)-(Number(s.baseStats?.[k])||0);if(f.baseStats&&d)st[k]=d;}return {nome:f.name,tipos:[f.type1,f.type2],st,arte:f};};
  const deEspecie=(s,F)=>({k:'sp',nome:s.name||'Sem nome',tipos:[s.type1,s.type2],baseStats:s.baseStats,abilities:abs(s),moves:(s.moves||[]).filter(m=>m.name),arte:s,megas:F.filter(f=>/mega|primal/i.test(f.kind||'')&&f.status!=='archived').map(f=>({nome:f.name,tipos:[f.type1,f.type2],baseStats:f.baseStats,abilities:abs(f),arte:f})),outra:outraDe(s,F)});
  const deForma=(f,s)=>({k:'fo',nome:f.name||'Forma',tipos:[f.type1,f.type2],baseStats:f.baseStats,abilities:abs(f),moves:(s?.moves||[]).filter(m=>m.name),arte:f,megas:[]});
  async function foto(x){const u=x?.coverUrl||x?.artUrl||x?.thumbUrl||x?.parentSpriteUrl;if(u)return new URL(u,location.href).href;const id=x?.coverArtId||x?.artId;try{const r=id?await A().assetImage(id,false):'';return /^data:image\/svg/.test(r)?'':r;}catch(e){return '';}}
  /* cinco golpes que combinam: os mais fortes de tipos diferentes e um de status */
  function escolhe(b,level){
    const L=b.moves.map((m,i)=>({m,i})).filter(x=>nivelDe(x.m)<=level),t=b.tipos.filter(Boolean),st=b.baseStats||{};
    const nota=({m})=>/status/i.test(m.category)?0:(Number(m.power)||0)*(m.accuracy==null?1:Math.min(1,Number(m.accuracy)/90))*(t.includes(m.type)?1.5:1)*((/special/i.test(m.category)?st.spa:st.atk)||50);
    const D=L.filter(x=>nota(x)>0).sort((a,z)=>nota(z)-nota(a)),out=[];for(const x of D){if(out.length>=4)break;if(!out.some(o=>o.m.type===x.m.type))out.push(x);}for(const x of D){if(out.length>=4)break;if(!out.includes(x))out.push(x);}
    // golpe com texto próprio tem que aparecer no teste
    const prop=L.find(x=>x.m.text&&window.hhLeitor&&!window.hhLeitor.pronta('golpe',x.m.name)&&!out.includes(x)),s=L.find(x=>/status/i.test(x.m.category));if(prop)out.push(prop);else if(s)out.push(s);
    return out.slice(0,5).map(x=>x.i);
  }
  const estiloDe=b=>{const s=b.baseStats||{};if(!b.baseStats)return 'balanced';const m=Math.max(...K.map(k=>s[k]||0));return s.spe===m?'speedy':s.atk===m?'attacker':s.spa===m?'special':s.hp===m||s.def===m||s.spd===m?'tank':'balanced';};
  async function ficha(c){
    const b=base(c.src);if(!b)throw Error('Escolha um Pokémon.');const level=Math.max(1,Math.min(100,Number(c.level)||50)),estilo=c.estilo||estiloDe(b);
    if(b.k==='of')return {especie:b.slug,level,estilo};
    const ab=b.abilities[c.ab]||b.abilities[0]||{},mv=(c.mv||escolhe(b,level)).map(i=>b.moves[i]).filter(Boolean);let moves=mv;
    if(!moves.length&&b.golpesDe){const f=await janela().hhSim.monta({especie:b.golpesDe,level}).catch(()=>null);moves=(f?.moves||[]).map(m=>({...m,text:m.desc}));}
    return {name:b.nome,types:b.tipos.filter(Boolean),baseStats:b.baseStats,level,estilo,ability:ab.name||'',abilityText:ab.text||'',moves,img:await foto(b.arte),item:c.item||'',
      outraForma:b.outra?{name:b.outra.nome,types:b.outra.tipos.filter(Boolean),img:await foto(b.outra.arte),st:b.outra.st}:null,
      megas:await Promise.all(b.megas.map(async m=>({name:m.nome,types:m.tipos.filter(Boolean),baseStats:m.baseStats,ability:m.abilities[0]?.name||'',abilityText:m.abilities[0]?.text||'',img:await foto(m.arte)})))};
  }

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
      aviso('Preparando as lutas…');await liga();const w=janela(),eu=[await ficha(S.eu[0])],level=eu[0].level,meu=S.foe[0].src,R=[],bst=eu[0].baseStats?K.reduce((a,k)=>a+(Number(eu[0].baseStats[k])||0),0):540,lista8=RIVAIS.find(r=>bst<=r[0])[1].split(','),alvos=[...(meu&&!lista8.includes(meu.slice(3))?[{nome:base(meu)?.nome,f:()=>ficha(S.foe[0])}]:[]),...lista8.map(r=>({nome:cap(r),f:async()=>({especie:r,level,estilo:'balanced'})}))];
      for(const [i,a] of alvos.entries()){aviso(`Lutando contra ${a.nome}… ${i+1} de ${alvos.length}`);let r=null;try{r=await w.hhSim.varias({eu,foe:[await a.f()],n:40});}catch(e){r={n:0,pct:0,turnos:0,erros:[String(e.message||e)]};}R.push({nome:a.nome,...r});pinta(R);}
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
    const box=el.querySelector('.sm-rev'),b=base(S.eu[0].src),v=++rev;if(!b||b.k==='of'){box.innerHTML='<p class="sm-vazio">Escolha um Pokémon seu para revisar.</p>';return;}
    box.innerHTML='<p class="sm-vazio">Lendo os textos…</p>';try{await LT().carrega();}catch(e){box.innerHTML=`<p class="sm-erro">${esc(e.message)}</p>`;return;}await new Promise(r=>setTimeout(r,20));if(v!==rev)return;
    const r=revisa(b),ic={sim:'✓',pronta:'✓',parte:'~',nao:'✗',erro:'✗',conto:'·'},ord={erro:0,nao:1,parte:2,conto:3,sim:4,pronta:5},L=[...r.itens].sort((a,z)=>ord[a.ok]-ord[z.ok]),bom=L.filter(x=>/sim|pronta/.test(x.ok)).length,quieto=L.filter(x=>x.ok==='pronta'||x.ok==='sim'&&!x.falhas?.length),fala=L.filter(x=>!quieto.includes(x));
    box.innerHTML=`<div class="sm-media"><b>${bom}/${L.length}</b><span>${L.length?'Abilities e moves funcionam por inteiro':'Nada para revisar'}</span></div>${r.dados.map(x=>`<p class="sm-erro">${esc(x)}</p>`).join('')}<ul class="sm-itens">${fala.map(x=>`<li class="${x.ok}"><i>${ic[x.ok]}</i><div><b>${esc(x.nome)}</b><small>${x.tipo==='golpe'?'Move':'Ability'}${x.dono!==b.nome?` de ${esc(x.dono)}`:''}. ${esc(x.nota)}</small>${(x.nao||[]).map(t=>`<p><em>Não vale:</em> ${esc(t)}</p>`).join('')}${(x.parte||[]).map(t=>`<p><em>Em parte:</em> ${esc(t)}</p>`).join('')}${(x.falhas||[]).map(t=>`<p><em>Sem diferença no teste rápido:</em> ${esc(t)}</p>`).join('')}${x.longo?'<p><em>Texto com mais de 900 letras.</em></p>':''}</div></li>`).join('')}</ul>${quieto.length?`<details><summary>${quieto.length} sem problema</summary><ul class="sm-itens">${quieto.map(x=>`<li class="sim"><i>✓</i><div><b>${esc(x.nome)}</b><small>${esc(x.nota)}</small></div></li>`).join('')}</ul></details>`:''}`;
  }

  /* ---------- tela ---------- */
  function opcoes(src){
    const o=(v,n)=>`<option value="${esc(v)}" ${v===src?'selected':''}>${esc(n)}</option>`,g=(n,L)=>L.length?`<optgroup label="${n}">${L.join('')}</optgroup>`:'',e=app().editor,az=(a,b)=>String(a.name).localeCompare(String(b.name));
    return g('No editor agora',e?[o('ed:',(e.model.name||'Sem nome')+' (sem salvar)'),...e.forms.map((f,i)=>o('ed:'+i,(f.name||'Forma')+' (sem salvar)'))]:window.POKEDEX_GM_MEGA?.m?[o('mg:',window.POKEDEX_GM_MEGA.m.name+' (sem salvar)')]:[])+g('Espécies',[...todos()].sort(az).map(s=>o('sp:'+s.id,s.name)))+g('Formas e Megas',[...formas()].sort(az).map(f=>o('fo:'+f.id,f.name)))+g('Megas independentes',[...megas()].sort(az).map(m=>o('me:'+m.id,m.name)))+g('Oficial',[`<option value="of:" ${src.startsWith('of:')?'selected':''}>Pokémon oficial, pelo nome</option>`]);
  }
  function cartao(l,i){
    const c=S[l][i],b=c.src?base(c.src):null,of=c.src.startsWith('of:'),P=`data-l="${l}" data-i="${i}"`,sel=b&&!of?(c.mv||escolhe(b,c.level)):[],st=b?.baseStats;
    return `<section class="sm-carta"><header><b>${l==='eu'?'Seu lado':'Rival'}${S.dbl?` ${i+1}`:''}</b>${st?`<span>BST ${K.reduce((a,k)=>a+(Number(st[k])||0),0)}</span>`:''}</header>
      <div class="sm-quem"><div class="sm-foto" data-foto="${l}${i}"></div><div><select ${P} data-c="src" aria-label="Pokémon">${opcoes(c.src)}</select>${of?`<input ${P} data-c="of" list="smOficiais" value="${esc(cap(c.src.slice(3)))}" placeholder="Nome oficial" aria-label="Nome do Pokémon oficial">`:''}${b&&!of?`<div class="types">${b.tipos.filter(Boolean).map(t=>`<span class="type ${esc(t.toLowerCase())}">${esc(t)}</span>`).join('')}</div>`:''}</div></div>
      <div class="sm-linha"><label>Nível<input type="number" min="1" max="100" ${P} data-c="level" value="${c.level}"></label><label>Pontos em<select ${P} data-c="estilo">${Object.entries(ESTILOS).map(([k,n])=>`<option value="${k}" ${(c.estilo||(b?estiloDe(b):'balanced'))===k?'selected':''}>${n}</option>`).join('')}</select></label></div>
      ${of?'<p class="sm-nota">Golpes e Ability oficiais, sorteados pelo nível.</p>':b?`<label class="sm-cheio">Ability<select ${P} data-c="ab">${b.abilities.map((a,j)=>`<option value="${j}" ${j===+c.ab?'selected':''}>${esc(a.name)}</option>`).join('')||'<option>Sem Ability</option>'}</select></label><label class="sm-cheio">Item<input ${P} data-c="item" value="${esc(c.item)}" placeholder="Ex.: Leftovers"></label>
      <details class="sm-golpes" ${c.aberto?'open':''} ${P}><summary>Moves: ${sel.map(j=>esc(b.moves[j]?.name)).join(', ')||(b.golpesDe?'os do Pokémon oficial':'nenhum')}</summary><div>${b.moves.map((m,j)=>`<label class="${sel.includes(j)?'on':''}"><input type="checkbox" ${P} data-c="mv" value="${j}" ${sel.includes(j)?'checked':''}><span class="type ${esc(String(m.type).toLowerCase())}">${esc(m.type)}</span>${esc(m.name)}<small>${Number(m.power)||'—'}</small></label>`).join('')}</div></details>${b.megas.length?`<p class="sm-nota">Mega na luta: ${b.megas.map(m=>esc(m.nome)).join(', ')}.</p>`:''}`:''}</section>`;
  }
  function pintaTime(){
    const box=el.querySelector('.sm-time'),rol=el.querySelector('.sm-lado').scrollTop;
    box.innerHTML=lados().map(i=>cartao('eu',i)).join('')+'<div class="sm-vs">VS</div>'+lados().map(i=>cartao('foe',i)).join('');el.querySelector('.sm-lado').scrollTop=rol;
    for(const l of ['eu','foe'])for(const i of lados()){const b=base(S[l][i].src||'x:'),d=box.querySelector(`[data-foto="${l}${i}"]`);if(!d||!b)continue;if(b.k==='of'){const n=lista?.find(x=>x[1]===b.slug)?.[0];if(n)d.style.backgroundImage=`url(https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png)`;d.classList.toggle('px',!!n);}else foto(b.arte).then(u=>{if(u&&d.isConnected)d.style.backgroundImage=`url("${u}")`;});}
  }
  function cria(){
    el=document.createElement('section');el.id='gmSim';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Simulador de Fakemon');
    el.innerHTML=`<header class="sm-topo"><button type="button" class="btn" data-sm="volta">← Voltar</button><h2>Simulador</h2><button type="button" class="btn sm-monta" data-sm="monta">Montar</button></header>
      <div class="sm-corpo"><div class="sm-lado"><nav class="sm-abas">${[['time','Luta'],['forca','Força'],['rev','Revisão']].map(([k,n])=>`<button type="button" data-sm="aba" data-v="${k}">${n}</button>`).join('')}</nav>
        <div data-aba="time"><div class="sm-ops"><label><input type="checkbox" data-sm-v="dbl"> Dupla</label><label>Cenário<select data-sm-v="cena"><option value="standard">Padrão</option></select></label><label>Clima<select data-sm-v="clima"><option value="">Nenhum</option><option value="rain">Chuva</option><option value="sun">Sol forte</option><option value="sand">Areia</option><option value="snow">Neve</option></select></label></div><div class="sm-time"></div></div>
        <div data-aba="forca" hidden><p class="sm-nota">40 lutas sem tela contra cada um de 8 oficiais com BST parecido, e contra o rival escolhido. O computador joga dos dois lados: vale como medida, não como sentença.</p><button type="button" class="btn btn-primary" data-sm="forca">Medir força</button><div class="sm-forca"></div></div>
        <div data-aba="rev" hidden><p class="sm-nota">Lê cada Ability e move, testa numa luta curta e mostra o que não funciona.</p><div class="sm-rev"></div></div></div>
        <div class="sm-palco"><div class="sm-capa"><i class="gm-pory" aria-hidden="true"></i><p>Escolha os lados e comece.</p></div></div></div>
      <footer class="sm-pe"><p class="sm-aviso" role="status"></p><button type="button" class="btn btn-outline" data-sm="assiste">▶ Assistir</button><button type="button" class="btn btn-primary" data-sm="luta"><i class="nv sim mini" aria-hidden="true"></i>Lutar</button></footer><datalist id="smOficiais"></datalist>`;
    document.body.append(el);
    fetch(LT().FICHA+'assets/pokemon-list.json').then(r=>r.json()).then(L=>{lista=L;el.querySelector('#smOficiais').innerHTML=L.map(x=>`<option value="${esc(cap(x[1]))}">`).join('');pintaTime();}).catch(()=>{});
    el.addEventListener('click',e=>{const b=e.target.closest('[data-sm]');if(!b)return;const k=b.dataset.sm;if(k==='volta')fecha();if(k==='monta')el.classList.remove('lutando');if(k==='luta')luta(false);if(k==='assiste')luta(true);if(k==='forca')forca();if(k==='aba')aba(b.dataset.v);});
    el.addEventListener('toggle',e=>{const d=e.target.closest?.('.sm-golpes');if(d)S[d.dataset.l][+d.dataset.i].aberto=d.open;},true);
    el.addEventListener('change',e=>{
      const t=e.target,v=t.dataset.smV;if(v){S[v]=v==='dbl'?t.checked:t.value;if(v==='dbl')pintaTime();return;}
      const k=t.dataset.c;if(!k)return;const c=S[t.dataset.l][+t.dataset.i];
      if(k==='src')Object.assign(c,{src:t.value==='of:'?'of:lucario':t.value,ab:0,mv:null,estilo:''});else if(k==='of')c.src='of:'+t.value.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      else if(k==='mv'){const b=base(c.src);let L=[...(c.mv||escolhe(b,c.level))];const n=+t.value;if(t.checked){L.push(n);if(L.length>5)L.shift();}else L=L.filter(x=>x!==n);c.mv=L;}
      else if(k==='level'){c.level=Math.max(1,Math.min(100,Number(t.value)||50));}else c[k]=t.value;
      if(k==='src'&&t.dataset.l==='eu'){el.querySelector('.sm-forca').innerHTML='';}pintaTime();
    });
  }
  function aba(k){S.aba=k;el.querySelectorAll('[data-aba]').forEach(x=>x.hidden=x.dataset.aba!==k);el.querySelectorAll('[data-sm="aba"]').forEach(x=>x.classList.toggle('on',x.dataset.v===k));if(k==='rev')pintaRev();}
  function abre(src,onde){
    if(!el)cria();if(src)Object.assign(S.eu[0],{src,ab:0,mv:null,estilo:''});if(!S.eu[0].src||!base(S.eu[0].src)){const p=todos()[0];S.eu[0].src=p?'sp:'+p.id:'of:lucario';}if(!S.eu[1].src||!base(S.eu[1].src)){const p=todos()[1];S.eu[1].src=p?'sp:'+p.id:'of:gengar';}
    for(const c of S.foe)if(!base(c.src))c.src='of:garchomp';el.hidden=false;document.body.classList.add('gm-sim-aberto');el.classList.remove('lutando');aviso('');pintaTime();aba(onde||'time');LT().carrega().then(pintaTime).catch(()=>{});liga().catch(e=>aviso(e.message,'ruim'));
  }
  function fecha(){try{janela()?.hhSim?.fecha();}catch(e){}el.hidden=true;el.classList.remove('lutando');document.body.classList.remove('gm-sim-aberto');}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el&&!el.hidden){e.stopImmediatePropagation();fecha();}},true);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-sim-abre]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();abre(b.dataset.simAbre||'',b.dataset.simAba);},true);
  window.POKEDEX_SIMULADOR={abre,fecha,revisa:src=>revisa(base(src)),get janela(){return janela();},S};
})();
