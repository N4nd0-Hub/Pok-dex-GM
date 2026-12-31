/* =========================================================================
   Pokédex GM — Leitor de Abilities e Moves
   Mostra, enquanto o GM escreve, o que a batalha do site entende de cada
   frase. Usa os mesmos arquivos da Ficha (arena-leitor-v8.js e o motor), na
   versão que estiver no ar: o que aparece aqui é o que acontece na luta.
   window.POKEDEX_LEITOR = {carrega, le, testa, painel}
   ========================================================================= */
(()=>{
  'use strict';
  const FICHA=new URL('../ficha-pokemon/',location.href).href;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let pronto=null,versao='';
  const script=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=ok;s.onerror=()=>ko(Error('Não consegui abrir '+src.split('/').pop().split('?')[0]));document.head.append(s);});
  /* a ordem e a versão dos arquivos vêm da própria Ficha */
  function carrega(){
    return pronto||=(async()=>{
      const r=await fetch(FICHA+'index.html',{cache:'no-cache'});if(!r.ok)throw Error('A Ficha não respondeu.');const html=await r.text();
      versao=(html.match(/name="hh-build" content="([^"]+)"/)||[])[1]||'';
      const L=[...html.matchAll(/src="(scripts\/(?:marcas-golpe-v8|arena-(?:rules-v7|pesos-v8|leitor-v8|habilidades-v8|efeitos-v8|engine-v7|prova-v8))\.js[^"]*)"/g)].map(m=>m[1]);
      if(!L.some(x=>/leitor/.test(x)))throw Error('Esta versão da Ficha ainda não tem o leitor.');
      await Promise.all(L.map(x=>script(FICHA+x)));/* peças do montador: sem elas o leitor continua valendo */await script(FICHA+'scripts/montador-v8.js?v='+versao).catch(()=>{});if(!window.hhLeitor)throw Error('O leitor não abriu.');return window.hhLeitor;
    })().catch(e=>{pronto=null;throw e;});
  }
  /* formas alternativas (Ninetales Alola, Rotom Heat…): a tabela é a da Ficha. Sem ela, as telas seguem só com as espécies */
  let fms=null;const formas=()=>fms||=script(FICHA+'scripts/formas-v8.js?d='+new Date().toISOString().slice(0,13)).then(()=>window.hhFormas?.LISTA||[]).catch(()=>{fms=null;return [];});
  const le=(tipo,d)=>window.hhLeitor?.ler(tipo,d);
  /* luta a frase sozinha: uma vez com ela e outra sem, com os mesmos dados */
  function testa(tipo,d,frase,tipos){
    const P=window.hhProva;if(!P)return null;if(frase.mec)return [P.testa(tipo,{...d,name:'Teste',text:d.text,sem:String(d.text).replace(frase.txt,'').trim()},{mec:frase.mec,tipos})];const base={...d,name:d.name&&!window.hhLeitor.pronta(tipo,d.name)?d.name:'Teste'};
    if(frase.velha)return [P.testa(tipo,{...base,text:frase.txt},{regra:null,tipos})];
    return (frase.regras||[]).map(regra=>P.testa(tipo,{...base,text:d.text},{regra,tipos}));
  }

  const SELO={sim:['✓','Funciona'],parte:['~','Em parte'],nao:['✗','Não vale'],fora:['·','Fora da luta'],conto:['·','História']};
  const FRASES={
    ability:[['Ao entrar',['Ao entrar em campo, aumenta seu Attack em 1 estágio.','Quando entra em campo, invoca chuva por 5 turnos.','Ao entrar em campo, reduz a Defense dos inimigos em 1 estágio.']],
      ['Quando apanha',['Quando é atingido por golpe de contato, 30% de chance de causar Burn no atacante.','Quando for atingido por golpe Fire, ganha +1 estágio de Sp. Atk, no máximo 1 vez por turno.','É imune a golpes Ground e recupera 1/4 do HP máximo quando for atingido por um.','Aguenta um golpe fatal com 1 de HP, 1 vez por batalha.','Recebe 1 dado a menos de dano.']],
      ['Quando bate',['Ao causar dano, aumenta em 2 dados de dano.','Golpes de soco e de corte causam 1 dado a mais.','Cada vez que causa dano, aumenta em 1 dado de dano, acumulando até 3 vezes.','Golpes de contato têm 30% de chance de causar Poison.','Seus golpes Water causam +2 dados da QD de dano durante chuva.','Golpes Normal viram Ghost e recebem +20% de Power.','Golpes super efetivos contra ele causam 25% menos dano.']],
      ['Em troca',['Recebe Burn, mas recebe +2 Estágios de Attack.','Ao derrotar um inimigo, recebe Confusion, mas ganha +2 estágios de Attack.','Quando recebe Poison ou Toxic, ganha +1 estágio de Speed.']],['Vida e status',['Recupera 1/16 do HP máximo no fim de cada turno.','Quando o HP cai para metade ou menos, ganha +2 estágios de Defense, 1 vez por batalha.','Imune a Burn, Poison e Paralysis.','Enquanto estiver com 1/3 ou menos do HP, golpes Dark causam 50% a mais de dano.']],
      ['Ao derrotar',['Quando derrota um inimigo, ganha +1 estágio de Speed.','Quando derrota um inimigo, recupera 25% do HP máximo.']],
      ['Efetividade',['Torna todo dano recebido em neutro.','Não possui fraquezas.','Golpes pouco efetivos do usuário se tornam neutros.','Inverte suas fraquezas e resistências.','Resiste a golpes Fire e Water.','Golpes Dragon são super efetivos contra Fairy.']],
      ['Atributos',['Aumenta o maior atributo do usuário em 1 estágio ao derrotar um inimigo.','Troca a Defense e a Sp. Def do usuário.','Soma metade da Defense ao Attack.','Reduções de atributos no usuário viram aumentos.']],
      ['Limites',['O dano recebido nunca passa de 1/3 do HP máximo por golpe.','Ignora o primeiro golpe recebido ao entrar em campo.','A cada 3 turnos, cura 1/4 do HP máximo.','Para cada aliado derrotado, causa +10% de dano.','Quanto menor o HP, maior o dano, até 80%.']],
      ['Dupla',['Quando um aliado é derrotado, ganha +1 estágio de Attack.','Protege aliados de status.']]],
    golpe:[['Categoria',['É um golpe de corte.','Não faz contato.','Conta como soco e som.']],['Em troca',['Recebe Burn, mas recebe +2 Estágios de Attack.','30% de chance de receber Confusion, mas causa 2 dados a mais de dano.']],['Status',['30% de chance de causar Burn no alvo.','Deixa o alvo com Paralysis.','20% de chance de causar Flinch.']],
      ['Atributos',['O usuário ganha +1 estágio de Attack.','Reduz a Defense do alvo em 1 estágio.','Se derrotar o alvo, ganha +2 estágios de Attack.']],
      ['Dano',['O Power dobra se o alvo estiver com Burn.','Se o usuário estiver com menos da metade do HP, o Power aumenta em 50%.','Causa o dobro de dano contra Pokémon Dragon.','O dano usa a Speed do usuário em vez do Attack.']],
      ['Efetividade',['O golpe é super efetivo contra Water.','Ignora as resistências do alvo.','Causa 50% a mais de dano se o alvo for mais rápido.']],
      ['Vida',['Recupera metade do dano causado.','O usuário perde 1/4 do HP máximo.']],
      ['Campo',['Coloca Spikes no lado do inimigo.','Invoca chuva por 5 turnos.','Remove o item do alvo.']],
      ['Regra',['Tem prioridade +1.','Nunca erra.','Atravessa Protect.','O alvo não pode trocar por 3 turnos.']]]};
  const conta=r=>{const L=r.frases.filter(f=>f.ok!=='fora'&&f.ok!=='conto');return {n:L.length,sim:L.filter(f=>f.ok==='sim').length,parte:L.filter(f=>f.ok==='parte').length,nao:L.filter(f=>f.ok==='nao').length};};
  function linhaHTML(f,i,tipo){
    const [s,t]=SELO[f.ok],luta=f.regras?.length||f.velha||f.mec&&window.hhProva;
    return `<li class="lt-f ${f.ok}"><i title="${t}">${s}</i><div><p>${esc(f.txt)}</p>${f.diz.map(x=>`<b>${esc(x)}</b>`).join('')}${(f.sup||[]).map(x=>`<small>O leitor ${esc(x)}.</small>`).join('')}${f.ok==='nao'?`<small>A luta ignora esta frase.${f.resto?.length?` Palavras que ele não ligou a nada: ${esc(f.resto.slice(0,8).join(', '))}.`:''}</small>`:f.ok==='parte'&&f.resto?.length?`<small>Ficou de fora: ${esc(f.resto.slice(0,8).join(', '))}.</small>`:''}<div class="lt-luta" hidden></div></div><div class="lt-fim">${luta?`<button type="button" class="lt-b" data-lt="testa" data-i="${i}">▶ Testar</button>`:''}<button type="button" class="lt-tira" data-lt="tira" data-i="${i}" title="Tirar do texto" aria-label="Tirar do texto: ${esc(f.txt)}">✕</button></div></li>`;
  }
  function painelHTML(tipo,d){
    if(!String(d.text||'').trim())return `<div class="lt-topo"><span class="lt-nome">LEITOR</span><span class="lt-n">Escreva o efeito para ver o que a batalha entende.</span>${window.hhMontador?'<button type="button" class="lt-b" data-lt="montar">+ Mecânicas</button>':''}<button type="button" class="lt-b" data-lt="frases">Exemplos</button></div><div class="lt-frases" hidden></div>`;
    const r=le(tipo,d),c=conta(r);
    if(r.pronta)return `<div class="lt-topo"><span class="lt-nome">LEITOR</span><span class="lt-n">Regra pronta</span></div><p class="lt-aviso"><b>${esc(d.name)}</b> já tem regra própria no site. A luta usa a regra pronta, e não este texto. Para o texto valer, dê outro nome.</p>`;
    const cheio=c.n?Math.round(100*(c.sim+c.parte/2)/c.n):0;
    return `<div class="lt-topo"><span class="lt-nome">LEITOR</span><span class="lt-n">${c.n?`${c.sim} de ${c.n} ${c.n>1?'frases':'frase'}${c.parte?`, ${c.parte} em parte`:''}`:'Nenhuma regra de luta'}</span><span class="lt-barra"><i style="width:${cheio}%" class="${c.nao?'r':c.parte?'y':'g'}"></i></span>${window.hhMontador?'<button type="button" class="lt-b" data-lt="montar">+ Mecânicas</button>':''}<button type="button" class="lt-b" data-lt="frases">Exemplos</button></div><div class="lt-frases" hidden></div>
      ${r.limite?'<p class="lt-aviso">O texto passa de 900 letras. A batalha só recebe as primeiras 900.</p>':''}<ul>${r.frases.map((f,i)=>linhaHTML(f,i,tipo)).join('')}</ul>`;
  }
  function lutaHTML(R){
    const x=R.filter(Boolean);if(!x.length)return '';
    return x.map(p=>p.ok?`<div class="lt-cena ok"><span>✓ Mudou a luta. Cena: ${esc(p.cena)}</span>${p.com.map(l=>`<p${p.sem.includes(l)?'':' class="novo"'}>${esc(l)}</p>`).join('')}${p.novas.length?'':`<span>Sem o texto:</span>${p.sem.map(l=>`<p>${esc(l)}</p>`).join('')}`}</div>`
      :`<div class="lt-cena"><span>${p.erro?`✗ Deu erro na luta: ${esc(p.erro)}`:'Nenhuma cena de teste mostrou diferença. Confira no simulador.'}</span></div>`).join('');
  }

  /* onde o GM escreve: qual campo é o quê */
  const CAMPOS='textarea[data-ability-index][data-subfield="text"],textarea[data-form-ability-index][data-subfield="text"],textarea[data-mega-ability="text"],textarea[data-move-index][data-subfield="text"],#libAbilityDescription,#libMoveDescription,#ltTexto';
  const v=(x,s)=>x?.querySelector(s)?.value||'';
  function dados(t){
    const e=t.closest('.repeat-entry,.form-section,.modal-body')||document;let tipo='ability',d,tipos=[];
    if(t.id==='ltTexto'){tipo=v(document,'#ltTipo')==='golpe'?'golpe':'ability';d={name:v(document,'#ltNome'),type:v(document,'#ltTipo1'),category:v(document,'#ltCat'),power:v(document,'#ltPower')};tipos=[v(document,'#ltTipo1')];}
    else if(t.dataset.moveIndex!=null){tipo='golpe';const q=k=>v(e,`[data-move-index][data-subfield="${k}"]`);d={name:q('name'),type:q('type'),category:q('category'),power:q('power')};}
    else if(t.id==='libMoveDescription'){tipo='golpe';d={name:v(document,'#libMoveName'),type:v(document,'#libMoveType'),category:v(document,'#libMoveCategory'),power:v(document,'#libMovePower')};}
    else d={name:t.id==='libAbilityDescription'?v(document,'#libAbilityName'):t.dataset.megaAbility?v(e,'[data-mega-ability="name"]'):v(e,'[data-subfield="name"]')};
    const m=window.POKEDEX_GM_API?.app?.editor?.model;if(!tipos.length&&m&&!t.id)tipos=[m.type1,m.type2];
    return {tipo,d:{...d,text:t.value},tipos};
  }
  function pinta(t){
    let p=t._lt;if(!p||!p.isConnected){p=document.createElement('div');p.className='lt';t._lt=p;p._t=t;(t.closest('.field')||t).append?.(p);if(!p.isConnected)t.after(p);}
    if(!window.hhLeitor){p._k='';p.innerHTML='<div class="lt-topo"><span class="lt-nome">LEITOR</span><span class="lt-n">Abrindo…</span></div>';
      carrega().then(()=>t.isConnected&&pinta(t)).catch(e=>{p.innerHTML=`<div class="lt-topo"><span class="lt-nome">LEITOR</span><span class="lt-n">${esc(e.message)}</span><button type="button" class="lt-b" data-lt="de-novo">Tentar de novo</button></div>`;});return;}
    const {tipo,d}=dados(t),aberto=p.querySelector('.lt-frases:not([hidden])'),chave=tipo+JSON.stringify(d);
    if(p._k===chave&&p.childElementCount)return;// o campo perde o foco no clique: redesenhar aqui engoliria o botão
    p._k=chave;p.innerHTML=painelHTML(tipo,d);if(aberto)abreFrases(p,tipo);
  }
  function abreFrases(p,tipo){const q=p.querySelector('.lt-frases');if(!q)return;q.hidden=false;q.innerHTML=FRASES[tipo].map(([n,L])=>`<div><b>${n}</b>${L.map(x=>`<button type="button" data-lt="poe">${esc(x)}</button>`).join('')}</div>`).join('');}
  const espera=new WeakMap(),campoDe=el=>el.matches?.(CAMPOS)?el:(()=>{const e=el.closest?.('.repeat-entry,.form-section,.modal-body');const L=e?[...e.querySelectorAll(CAMPOS)]:[];return L.length===1?L[0]:null;})();
  // depois que o GM_API já guardou o valor
  document.addEventListener('input',e=>{const t=campoDe(e.target);if(!t)return;clearTimeout(espera.get(t));espera.set(t,setTimeout(()=>t.isConnected&&pinta(t),260));});
  document.addEventListener('change',e=>{const t=campoDe(e.target);if(t)pinta(t);});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-lt]');if(!b)return;const p=b.closest('.lt'),t=p?._t;if(!t)return;e.preventDefault();const {tipo,d,tipos}=dados(t);
    if(b.dataset.lt==='de-novo')pinta(t);
    if(b.dataset.lt==='frases'){const q=p.querySelector('.lt-frases');if(q.hidden)abreFrases(p,tipo);else q.hidden=true;}
    if(b.dataset.lt==='montar')window.POKEDEX_MONTADOR?.abre(t);
    if(b.dataset.lt==='tira'){const f=le(tipo,d).frases[+b.dataset.i];t.value=t.value.replace(f.txt,'').replace(/ {2,}/g,' ').trim();t.dispatchEvent(new Event('input',{bubbles:true}));pinta(t);}
    if(b.dataset.lt==='poe'){const s=t.value.trimEnd();t.value=(s?s+(/[.!?]$/.test(s)?' ':'. '):'')+b.textContent;t.dispatchEvent(new Event('input',{bubbles:true}));pinta(t);}
    if(b.dataset.lt==='testa'){const f=le(tipo,d).frases[+b.dataset.i],q=b.closest('.lt-f').querySelector('.lt-luta');if(!q.hidden){q.hidden=true;b.textContent='▶ Testar';return;}q.innerHTML=lutaHTML(testa(tipo,d,f,tipos.filter(Boolean)));q.hidden=false;b.textContent='Fechar';}
  });
  const olha=raiz=>raiz.querySelectorAll?.(CAMPOS).forEach(t=>{if(!t._lt?.isConnected)pinta(t);});
  /* leitor avulso: escrever sem abrir nenhum Pokémon */
  function abre(){
    const A=window.POKEDEX_GM_API,T=A.TYPES.map(t=>`<option>${t}</option>`).join('');
    A.modalShell('Leitor','Escreva uma Ability ou um move e veja o que a batalha entende',`<div class="modal-body"><div class="field-grid thirds"><div class="field"><label>É</label><select id="ltTipo"><option value="ability">Ability</option><option value="golpe">Move</option></select></div><div class="field"><label>Nome em inglês</label><input id="ltNome" placeholder="Ex.: Solar Fang"></div><div class="field"><label>Tipo do Pokémon ou do move</label><select id="ltTipo1">${T}</select></div><div class="field lt-so-golpe"><label>Categoria</label><select id="ltCat"><option>Physical</option><option>Special</option><option>Status</option></select></div><div class="field lt-so-golpe"><label>Power</label><input id="ltPower" type="number" min="0" max="999" value="80"></div></div><div class="field full mt"><label>Efeito em português</label><textarea id="ltTexto" style="min-height:120px" placeholder="Quando é atingido por golpe de contato, 30% de chance de causar Burn no atacante."></textarea></div></div>`,'<button class="btn btn-primary" data-action="closeModal">Fechar</button>');
    const m=document.getElementById('modal');m.dataset.kind='leitor';const troca=()=>m.classList.toggle('lt-golpe',v(document,'#ltTipo')==='golpe');m.querySelector('#ltTipo').addEventListener('change',troca);troca();olha(m);document.getElementById('ltTexto').focus();
  }
  document.addEventListener('DOMContentLoaded',()=>{const m=document.getElementById('modal');if(!m)return;let q=0;new MutationObserver(()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>olha(m));}).observe(m,{childList:true,subtree:true});});
  window.POKEDEX_LEITOR={dados,carrega,formas,le,testa,conta,abre,pinta,lutaHTML,FICHA,FRASES,get versao(){return versao;}};
})();
