/* =========================================================================
   Pokédex GM — Aparições
   O Mestre escolhe a raridade, a chance, o nível mínimo e onde cada fakemon
   aparece na Ficha (Explorar, Desafio Sem Fim e times dos bots). Cada ajuste
   vai para a tabela pokedex_wild na hora. As regras são as da Ficha
   (scripts/fakemon-solto-v8.js), carregadas dela.
   window.POKEDEX_GM_APARICOES = {abre, monta}
   ========================================================================= */
((root)=>{
  'use strict';
  /* golpe com "Lv. 16 / TM" → nível 16, como a Ficha lê */
  const lv=t=>{const m=/(?:lv\.?|level|nível)\s*(\d+)/i.exec(String(t||''));return m?Number(m[1]):null;};
  const monta=s=>({gmId:s.id,name:s.name,slug:s.slug,classification:s.classification,types:[s.type1,s.type2].filter(Boolean),baseStats:s.baseStats,evolution:s.evolution||{},moves:(s.moves||[]).map(m=>({...m,learnLevel:lv(m.learn)})),raw:s});
  if(typeof module!=='undefined'&&module.exports){module.exports={monta,lv};return;}
  const A=()=>root.POKEDEX_GM_API,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let F=null,conf={},busca='',filtro='todos',ordem='dex',indo=null;const fila=new Map();
  function regras(){return indo||=(async()=>{const base=root.POKEDEX_LEITOR?.FICHA||new URL('../ficha-pokemon/',location.href).href,h=await (await fetch(base+'?t='+Date.now(),{cache:'no-store'})).text(),m=/src="(scripts\/fakemon-solto-v8\.js[^"]*)"/.exec(h);if(!m)throw Error('A Ficha ainda não tem as aparições.');await new Promise((ok,ko)=>{const s=document.createElement('script');s.src=base+m[1];s.onload=ok;s.onerror=()=>ko(Error('Não consegui abrir as regras da Ficha.'));document.head.append(s);});F=root.hhFakemonSolto;})().catch(e=>{indo=null;throw e;});}
  async function le(){const {app}=A();if(app.mode==='demo'||!app.client)return;const {data,error}=await app.client.from('pokedex_wild').select('species_id,data').limit(1000);if(error)throw error;conf=Object.fromEntries(data.map(x=>[x.species_id,x.data||{}]));}
  const dados=()=>F.avalia(A().app.published.map(monta),conf),n1=v=>String(Math.round(v*100)/100).replace('.',',');
  const padrao=c=>{const d=F.limpa(c);return d.raridade==='auto'&&d.chance==null&&d.nivel==null&&Object.keys(F.LOCAIS).every(k=>d[k]);};
  async function grava(id){
    const {app}=A(),st=t=>{const e=document.querySelector(`.ap-l[data-id="${CSS.escape(id)}"] .ap-salvo`);if(e){e.textContent=t;e.className='ap-salvo '+(t==='Salvo'?'ok':t==='Salvando…'?'':'erro');}};
    if(app.mode==='demo'||!app.gm){st('Entre como GM');return;}st('Salvando…');
    const T=app.client.from('pokedex_wild'),c=conf[id];let r;try{r=await (!c||padrao(c)?T.delete().eq('species_id',id):T.upsert({species_id:id,data:F.limpa(c),updated_at:new Date().toISOString()},{onConflict:'species_id'}));}catch(e){r={error:e};}
    st(r.error?'Não salvou: '+(r.error.message||'sem conexão'):'Salvo');
  }
  const agenda=(id,ms)=>{clearTimeout(fila.get(id));fila.set(id,setTimeout(()=>{fila.delete(id);grava(id);},ms));};
  function linha(a){
    const s=a.s.raw,img=s.thumbUrl||s.coverUrl||'',R=F.RAR,o=(v,t)=>`<option value="${v}" ${a.conf.raridade===v?'selected':''}>${t}</option>`;
    return `<article class="ap-l ${a.dentro?'':'fora'}" data-id="${esc(a.id)}"><div class="ap-arte">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:''}</div>
      <div class="ap-n"><b>${esc(a.nome)}</b><small>${a.s.types.map(esc).join(' / ')} · BST ${a.bst}</small><span class="ap-st">${a.dentro?'Aparece':esc(a.motivo)}</span><span class="ap-salvo" role="status"></span></div>
      <label class="ap-c"><span>Raridade</span><select data-ap="raridade">${o('auto',`Automático (${a.dentro||a.motivo==='Chance 0%'?R[a.auto].n:'fora'})`)}${Object.entries(R).map(([k,r])=>o(k,`${r.n} (${n1(r.c)}%)`)).join('')}${o('nunca','Não aparece')}</select></label>
      <label class="ap-c"><span>Chance %</span><input data-ap="chance" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="${a.conf.chance??''}" placeholder="${n1(F.RAR[a.raridade].c)}"></label>
      <label class="ap-c"><span>Nível mín.</span><input data-ap="nivel" type="number" min="1" max="100" inputmode="numeric" value="${a.conf.nivel??''}" placeholder="${a.nivel}"></label>
      <div class="ap-o">${Object.entries(F.LOCAIS).map(([k,t])=>`<label><input type="checkbox" data-ap="${k}" ${a.conf[k]?'checked':''}>${t}</label>`).join('')}</div></article>`;
  }
  const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function lista(){
    const L=dados(),q=norm(busca),v=L.filter(a=>(!q||norm(a.nome+' '+a.s.types.join(' ')).includes(q))&&(filtro==='todos'||(filtro==='sim')===a.dentro));
    v.sort((a,b)=>ordem==='nome'?a.nome.localeCompare(b.nome):ordem==='bst'?a.bst-b.bst:ordem==='chance'?(b.dentro?b.chance:-1)-(a.dentro?a.chance:-1):(a.s.raw.dex||9e9)-(b.s.raw.dex||9e9)||a.nome.localeCompare(b.nome));
    const el=document.getElementById('apLista');if(!el)return;el.innerHTML=v.map(linha).join('')||'<p class="mv-nada">Nenhum fakemon aqui.</p>';document.getElementById('apConta').textContent=`${L.filter(a=>a.dentro).length} de ${L.length} aparecem`;
  }
  async function abre(id){
    const S=A();if(!S.app.gm){S.closeModal();return;}
    S.modalShell('Aparições','Raridade e chance de cada fakemon na Ficha','<div class="modal-body" id="apCorpo"><p class="mv-nada">Abrindo…</p></div>');const m=document.getElementById('modal');m.dataset.kind='aparicoes';
    try{await Promise.all([regras(),le()]);}catch(e){const c=document.getElementById('apCorpo');if(c)c.innerHTML=`<p class="mv-nada">${esc(e.message)}</p>`;return;}
    const c=document.getElementById('apCorpo');if(!c)return;const alvo=S.app.published.find(s=>s.id===id);busca=alvo?alvo.name:'';filtro='todos';
    c.innerHTML=`<div class="info-strip">A chance vale por encontro, em áreas do tipo do fakemon. Chance em branco usa a da raridade. As que você não digitar somam no máximo ${F.TETO}% por encontro; as digitadas valem inteiras. No automático, evolução final e fakemon muito forte não aparecem.</div>
      <form class="ap-senha" id="apSenha"><div><b>Senha dos Extras</b><small id="apSenhaSt">…</small></div><input type="password" maxlength="80" autocomplete="new-password" placeholder="Nova senha" aria-label="Nova senha dos Extras"><button class="btn btn-primary btn-sm">Salvar senha</button><button type="button" class="btn btn-outline btn-sm" data-ap-tira>Remover</button></form>
      <div class="ap-barra"><input id="apBusca" type="search" placeholder="Buscar nome ou tipo" value="${esc(busca)}"><select id="apFiltro"><option value="todos">Todos</option><option value="sim">Aparecem</option><option value="nao">Não aparecem</option></select><select id="apOrdem"><option value="dex">Número</option><option value="nome">Nome</option><option value="bst">BST</option><option value="chance">Chance</option></select><b id="apConta"></b></div><div id="apLista" class="ap-lista"></div>`;
    document.getElementById('apOrdem').value=ordem;lista();situacao();
  }
  /* senha que libera, na Pokédex da Ficha, os Pokémon que o personagem ainda não viu */
  const diz=t=>{const e=document.getElementById('apSenhaSt');if(e)e.textContent=t;};
  async function situacao(){const {app}=A();if(app.mode==='demo'||!app.client)return diz('Entre como GM para mudar.');try{const {data,error}=await app.client.rpc('pokedex_lock_info');if(error)throw error;diz(data.tem?'Há uma senha ativa.':'Sem senha: só o Modo Mestre libera tudo.');}catch(e){diz('Não consegui consultar.');}}
  async function senha(v){const {app}=A();if(app.mode==='demo'||!app.gm)return diz('Entre como GM para mudar.');diz('Salvando…');try{const {error}=await app.client.rpc('pokedex_set_lock',{p_pass:v});if(error)throw error;diz(v?'Senha salva. Quem usava a antiga precisa da nova.':'Senha removida.');const i=document.querySelector('#apSenha input');if(i)i.value='';}catch(e){diz('Não salvou: '+(e.message||'sem conexão'));}}
  document.addEventListener('submit',e=>{if(e.target.id!=='apSenha')return;e.preventDefault();const v=e.target.querySelector('input').value.trim();v.length<4?diz('Use pelo menos 4 letras.'):senha(v);});
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-ap-tira]')&&confirm('Remover a senha? Quem liberou com ela volta a ver só o que encontrou.'))senha(null);});
  document.addEventListener('input',e=>{if(e.target.id==='apBusca'){busca=e.target.value;lista();}});
  document.addEventListener('change',e=>{
    const t=e.target;if(t.id==='apFiltro'){filtro=t.value;return lista();}if(t.id==='apOrdem'){ordem=t.value;return lista();}
    const k=t.dataset?.ap,l=t.closest?.('.ap-l');if(!k||!l)return;const id=l.dataset.id;
    conf[id]=F.limpa({...conf[id],[k]:t.type==='checkbox'?t.checked:t.value});
    const a=dados().find(x=>x.id===id),nova=document.createElement('div');nova.innerHTML=linha(a);const n=nova.firstElementChild;l.replaceWith(n);n.querySelector(`[data-ap="${k}"]`)?.focus({preventScroll:true});document.getElementById('apConta').textContent=`${dados().filter(x=>x.dentro).length} de ${dados().length} aparecem`;agenda(id,350);
  });
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ap-abre]');if(b){e.preventDefault();abre(b.dataset.apAbre);}});
  root.POKEDEX_GM_APARICOES={abre,monta,get conf(){return conf;}};
})(typeof window!=='undefined'?window:globalThis);
