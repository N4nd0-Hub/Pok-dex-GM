/* Pokédex GM — Gerador de Move Pool por perfil.
   O GM escolhe o "perfil" do Pokémon (Atacante Especial, Tanque, Suporte…),
   e o gerador monta uma lista de golpes por nível + Treino/TM/Tutor com os
   tipos do Pokémon, golpes Normal e cobertura opcional. Os dados oficiais vêm
   de move-pool-data.js (PokéAPI); os textos em português são buscados pelo
   mesmo tradutor do editor (POKEDEX_MOVE_LOOKUP) ao aplicar.
   Exposto em window.POKEDEX_MOVE_PROFILES. */
(function(){
  'use strict';
  const DATA=window.POKEDEX_MOVE_POOL_DATA;
  if(!DATA)return;
  const ALL_TYPES=['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
  const F=Object.fromEntries(DATA.fields.map((k,i)=>[k,i]));
  const MOVES=DATA.moves.map(r=>({name:r[F.name],type:r[F.type],cat:r[F.cat],power:r[F.power],acc:r[F.acc],pri:r[F.pri],
    gen:r[F.gen],learners:r[F.learners],tm:r[F.tm],levelup:r[F.levelup],tags:new Set(r[F.tags])}));
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');

  /* ---------- Perfis ---------- */
  const PROFILES={
    physical:{label:'Atacante Físico',icon:'⚔',desc:'Golpes físicos fortes dos seus tipos, Swords Dance/Bulk Up e prioridade.',cats:['Physical'],atk:9,status:3,setups:['setup-atk'],utility:['priority','protect']},
    special:{label:'Atacante Especial',icon:'✦',desc:'Golpes especiais dos seus tipos, Nasty Plot/Calm Mind e cobertura especial.',cats:['Special'],atk:9,status:3,setups:['setup-spa'],utility:['protect','drain']},
    mixed:{label:'Misto',icon:'⚡',desc:'Metade físico, metade especial. Bom para Pokémon com Attack e Sp.Atk parecidos.',cats:['Physical','Special'],atk:10,status:2,setups:['setup-atk','setup-spa'],utility:['protect']},
    tank:{label:'Tanque',icon:'🛡',desc:'Poucos ataques, defesa (Harden, Iron Defense, Amnesia), cura e Protect.',cats:['auto'],atk:6,status:6,setups:['setup-def'],utility:['heal','protect','hazard','status']},
    support:{label:'Suporte',icon:'✚',desc:'Telas, cura, status (Thunder Wave, Will-O-Wisp), debuffs e troca.',cats:['auto'],atk:5,status:7,setups:[],utility:['screen','heal','status','debuff','pivot','util']},
    speed:{label:'Veloz',icon:'➶',desc:'Prioridade, U-Turn/Volt Switch, Agility/Dragon Dance e golpes de alto acerto.',cats:['auto'],atk:8,status:3,setups:['setup-spe'],utility:['priority','pivot']},
    trickster:{label:'Trapaceiro',icon:'☠',desc:'Status, armadilhas, hazards, debuffs e golpes com efeitos secundários.',cats:['auto'],atk:6,status:6,setups:[],utility:['status','trap','hazard','debuff','util']},
    // Estratégias competitivas: definem o papel do Pokémon no time.
    bulky:{group:'strategy',label:'Bulky',icon:'🪨',desc:'Tanque que bate: aguenta golpes e responde com STAB fortes, Bulk Up/Calm Mind, dreno e cura.',cats:['auto'],atk:8,status:4,setups:['setup-atk','setup-spa','setup-def'],utility:['drain','heal','status'],power:'high'},
    sweeper:{group:'strategy',label:'Sweeper',icon:'💨',desc:'Rápido e frágil: Dragon Dance/Nasty Plot/Agility, os golpes mais fortes e prioridade para limpar o time.',cats:['auto'],atk:10,status:2,setups:['setup-atk','setup-spa','setup-spe'],utility:['priority','crit'],power:'high'},
    wallbreaker:{group:'strategy',label:'Wallbreaker',icon:'💥',desc:'Quebra tanques: só golpes de muito poder, recoil e cobertura extra; quase nenhum status.',cats:['auto'],atk:11,status:1,setups:[],utility:['recoil','crit'],power:'high'},
    stall:{group:'strategy',label:'Stall',icon:'⏳',desc:'Vence pelo desgaste: cura, Toxic/Will-O-Wisp, hazards, armadilhas, defesa e poucos ataques.',cats:['auto'],atk:4,status:8,setups:['setup-def'],utility:['heal','status','hazard','trap','screen','util']},
    pivot:{group:'strategy',label:'Pivô',icon:'↺',desc:'Entra, causa estrago e sai: U-turn/Volt Switch, Parting Shot, status e golpes que baixam atributos.',cats:['auto'],atk:7,status:5,setups:[],utility:['pivot','status','debuff','lower']},
    lead:{group:'strategy',label:'Lead / Hazards',icon:'⛰',desc:'Abre a luta: Stealth Rock/Spikes, Taunt, telas, golpes rápidos e de suporte.',cats:['auto'],atk:6,status:6,setups:[],utility:['hazard','screen','util','priority','status']}
  };
  const TM_ONLY=new Set(['Protect','Detect','Endure','Toxic','Attract','Rest','Substitute','Sleep Talk','Facade','Helping Hand','Roar','Whirlwind']);
  // golpes sem utilidade num move pool automático (só entram se o GM fixar)
  const JUNK=new Set(['Foresight','Odor Sleuth','Miracle Eye','Lucky Chant']);
  const SIZES={compact:{label:'Compacto',lvl:12,tm:6},standard:{label:'Padrão',lvl:18,tm:10},full:{label:'Completo',lvl:26,tm:16},custom:{label:'Personalizado',lvl:20,tm:12}};

  /* ---------- Categoria dos golpes ----------
     share = quanto dos ataques deve ser de cada lado. Zero = nunca aparece. */
  const CATEGORIES={
    auto:{label:'Automático',desc:'Pelo perfil e atributos'},
    physical:{label:'Só físico',desc:'Nenhum especial',share:{Physical:1,Special:0}},
    morePhysical:{label:'Mais físico',desc:'3 físicos : 1 especial',share:{Physical:.75,Special:.25}},
    mixed:{label:'Equilibrado',desc:'Metade de cada',share:{Physical:.5,Special:.5}},
    moreSpecial:{label:'Mais especial',desc:'3 especiais : 1 físico',share:{Physical:.25,Special:.75}},
    special:{label:'Só especial',desc:'Nenhum físico',share:{Physical:0,Special:1}}
  };
  const STATUS_LEVELS={auto:{label:'Do perfil'},none:{label:'Nenhum',share:0},low:{label:'Poucos',share:.15},high:{label:'Muitos',share:.6}};
  /* ---------- Funções: o GM pode pedir ou evitar cada uma ---------- */
  const has=(...t)=>m=>t.some(x=>m.tags.has(x));
  const FUNCS={
    boostAtk:{label:'Boost ofensivo',tip:'Swords Dance, Nasty Plot, Calm Mind…',test:has('setup-atk','setup-spa')},
    boostDef:{label:'Boost defensivo',tip:'Iron Defense, Amnesia, Harden…',test:has('setup-def')},
    boostSpe:{label:'Boost de Speed',tip:'Agility, Dragon Dance, Rock Polish…',test:has('setup-spe')},
    heal:{label:'Cura',tip:'Recover, Roost, Synthesis, Rest, Wish…',test:m=>m.tags.has('heal')||m.name==='Rest'||m.name==='Wish'},
    protect:{label:'Proteção',tip:'Protect, Detect, Endure…',test:has('protect')},
    status:{label:'Causar status',tip:'Thunder Wave, Will-O-Wisp, Toxic, sono…',test:m=>m.cat==='Status'&&m.tags.has('status')},
    debuff:{label:'Baixar atributos',tip:'Growl, Charm, Scary Face…',test:has('debuff')},
    hazard:{label:'Hazards',tip:'Stealth Rock, Spikes, Toxic Spikes, Sticky Web',test:has('hazard')},
    screen:{label:'Telas',tip:'Reflect, Light Screen, Safeguard…',test:has('screen')},
    field:{label:'Clima e terreno',tip:'Rain Dance, Trick Room, Tailwind…',test:has('field')},
    pivot:{label:'Pivô',tip:'U-turn, Volt Switch, Baton Pass, Teleport…',test:has('pivot')},
    trap:{label:'Armadilha',tip:'Mean Look, Infestation, Whirlpool…',test:has('trap')},
    priority:{label:'Prioridade',atk:true,tip:'Quick Attack, Aqua Jet…',test:m=>m.tags.has('priority')&&m.tags.has('atk')},
    drain:{label:'Dreno',atk:true,tip:'Giga Drain, Drain Punch…',test:has('drain')},
    effect:{label:'Efeito secundário',atk:true,tip:'Ataques que podem queimar, paralisar ou baixar atributos',test:has('ailment','lower')},
    crit:{label:'Crítico alto',atk:true,tip:'Slash, Night Slash, Stone Edge…',test:has('crit')},
    multi:{label:'Vários acertos',atk:true,tip:'Pin Missile, Rock Blast…',test:has('multi')},
    recoil:{label:'Recoil',atk:true,tip:'Double-Edge, Flare Blitz…',test:has('recoil')},
    contact:{label:'Contato',atk:true,tip:'Golpes que encostam no alvo',test:has('contact')}
  };
  // Debuffs que só ajudam um dos lados
  const DEBUFF_SIDE={Leer:'Physical','Tail Whip':'Physical',Screech:'Physical','Metal Sound':'Special'};

  /* ---------- Gerador ---------- */
  // Sorteio estável por golpe: trocar um golpe ou opção não embaralha os outros.
  function noise(name,seed){let h=(2166136261^seed)>>>0;for(let i=0;i<name.length;i++)h=Math.imul(h^name.charCodeAt(i),16777619)>>>0;h^=h>>>13;h=Math.imul(h,1540483477)>>>0;h^=h>>>15;return ((h>>>0)%10000)/10000;}
  function coverageTypes(types){
    const chart=DATA.chart;const resisted=new Map();
    for(const t of types)for(const d of ALL_TYPES){if((chart[t]?.[d]??100)<100)resisted.set(d,(resisted.get(d)||0)+1);}
    const score=ALL_TYPES.filter(t=>!types.includes(t)&&t!=='Normal').map(t=>[t,[...resisted.keys()].reduce((s,d)=>s+((chart[t]?.[d]??100)>100?1:0),0)]);
    return score.sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  }
  /* Decide físico/especial: escolha do GM > perfil > atributos. */
  function categoryPlan(o){
    const manual=CATEGORIES[o.category]?.share;
    let share,why;
    if(manual){share=manual;why='Escolhido por você';}
    else{
      const cats=(PROFILES[o.profile]||PROFILES.physical).cats;
      if(!cats.includes('auto')){share={Physical:cats.includes('Physical')?1/cats.length:0,Special:cats.includes('Special')?1/cats.length:0};why='Definido pelo perfil';}
      else{
        const atk=Number(o.stats?.atk)||0,spa=Number(o.stats?.spa)||0;
        if(!atk&&!spa){share={Physical:.5,Special:.5};why='Sem atributos preenchidos';}
        else{share=Math.abs(atk-spa)<=10?{Physical:.5,Special:.5}:atk>spa?{Physical:1,Special:0}:{Physical:0,Special:1};why=`Attack ${atk} × Sp.Atk ${spa}`;}
      }
    }
    return {share,why,cats:['Physical','Special'].filter(c=>share[c]>0)};
  }
  const clampN=(v,lo,hi,def)=>{const n=Number(v);return Number.isFinite(n)&&v!==''&&v!=null?Math.max(lo,Math.min(hi,Math.round(n))):def;};
  function generate(opts){
    const o={types:['Normal'],profile:'physical',size:'standard',includeNormal:true,coverage:2,maxLevel:60,stats:null,seed:1,extraTypes:[],
      category:'auto',status:'auto',funcs:{},minPower:0,maxPower:0,minAcc:0,perExtra:1,lvlCount:20,tmCount:12,must:[],ban:[],levels:{},...opts};
    const P=PROFILES[o.profile]||PROFILES.physical,S=SIZES[o.size]||SIZES.standard;
    const lvlN=o.size==='custom'?clampN(o.lvlCount,1,60,S.lvl):S.lvl,tmN=o.size==='custom'?clampN(o.tmCount,0,40,S.tm):S.tm;
    const types=[...new Set(o.types.filter(Boolean))];
    // Tipos escolhidos à mão pelo GM (além dos tipos do Pokémon).
    const extra=[...new Set((o.extraTypes||[]).filter(t=>ALL_TYPES.includes(t)&&!types.includes(t)&&t!=='Normal'))];
    const learn=new Set([...types,...extra]);
    const atkType=t=>learn.has(t)||(t==='Normal'&&o.includeNormal),statusType=t=>learn.has(t)||t==='Normal';
    const high=P.power==='high',plan=categoryPlan(o),{share,cats}=plan;
    const wants=Object.keys(FUNCS).filter(k=>o.funcs?.[k]==='want'),avoids=Object.keys(FUNCS).filter(k=>o.funcs?.[k]==='avoid');
    const warnings=[];
    const perExtra=clampN(o.perExtra,1,4,1);

    /* --- filtros: valem para nível E para TM --- */
    const banned=new Set((o.ban||[]).map(key));
    const base=m=>!used.has(m.name)&&!banned.has(key(m.name))&&!JUNK.has(m.name)&&!avoids.some(k=>FUNCS[k].test(m));
    const minP=Number(o.minPower)||0,maxP=Number(o.maxPower)||0,minA=Number(o.minAcc)||0;
    const okAtk=m=>m.tags.has('atk')&&share[m.cat]>0&&!m.tags.has('slow')&&m.power>=minP&&(!maxP||m.power<=maxP)&&(m.acc==null||m.acc>=minA)&&base(m);
    // Status que só serve ao lado não usado fica de fora (Swords Dance num especial, Metal Sound num físico…).
    const okStatus=m=>{
      if(m.cat!=='Status'||!base(m))return false;
      const a=m.tags.has('setup-atk'),s=m.tags.has('setup-spa');
      if((a||s)&&!((a&&share.Physical>0)||(s&&share.Special>0)))return false;
      const side=DEBUFF_SIDE[m.name];return !side||share[side]>0;
    };

    /* --- pontuação e escolha --- */
    const used=new Set(),count={Physical:0,Special:0};
    const pop=m=>Math.log2(2+m.learners)/10;
    const balance=m=>{ // puxa para o lado que está abaixo da proporção pedida
      if(m.cat==='Status')return 0;
      const n=count.Physical+count.Special;return ((n?share[m.cat]-count[m.cat]/n:0)*3)+(share[m.cat]-.5)*.6;
    };
    const wantBonus=m=>wants.some(k=>FUNCS[k].test(m))?.35:0;
    const score=m=>pop(m)+(high?Math.min(150,m.power||0)/100:0)+noise(m.name,o.seed)*.4+balance(m)+wantBonus(m)+(m.cat==='Status'&&learn.has(m.type)?.6:0);
    const best=(filter,plus)=>{let top=null,ts=-1e9;for(const m of MOVES){if(!filter(m))continue;const v=score(m)+(plus?plus(m):0);if(v>ts){ts=v;top=m;}}return top;};
    const attacks=[],statuses=[],tms=[];
    const take=(m,list,more)=>{used.add(m.name);if(m.cat!=='Status')count[m.cat]++;list.push(more?{...m,...more}:m);return m;};

    /* --- 1) fixados pelo GM: entram sempre, ignorando os filtros --- */
    for(const x of o.must||[]){
      const m=MOVES.find(k=>key(k.name)===key(x.name));if(!m||used.has(m.name))continue;
      take(m,x.group==='tm'?tms:m.cat==='Status'?statuses:attacks,{locked:true});
    }
    const statusShare=STATUS_LEVELS[o.status]?.share??P.status/(P.atk+P.status);
    const atkN=Math.round(lvlN*(1-statusShare)),statusN=lvlN-atkN;

    /* --- 2) funções pedidas: pelo menos 1 (2 em listas maiores) --- */
    for(const k of wants){
      const f=FUNCS[k];if(k==='contact')continue; // contato só puxa a preferência
      let got=[...attacks,...statuses,...tms].filter(f.test).length;const need=lvlN>=18?2:1;
      while(got<need){
        const m=best(x=>f.test(x)&&(x.cat==='Status'?okStatus(x)&&statusType(x.type):!!okAtk(x)&&atkType(x.type)))
          ||(got===0&&!f.atk?best(x=>f.test(x)&&okStatus(x)):null);
        if(!m)break;take(m,TM_ONLY.has(m.name)?tms:m.cat==='Status'?statuses:attacks);got++;
      }
      if(!got)warnings.push(`Nenhum golpe de “${f.label}” cabe nos tipos e limites escolhidos.`);
    }

    /* --- 3) ataques por nível --- */
    const room=()=>attacks.length<atkN;
    for(const u of P.utility)if(['priority','drain','recoil','crit','lower'].includes(u)&&room()&&!attacks.some(m=>m.tags.has(u))){
      const m=best(x=>x.tags.has(u)&&okAtk(x)&&atkType(x.type),x=>learn.has(x.type)?.5:0);if(m)take(m,attacks);
    }
    if(o.size!=='compact'){
      const cap=Math.max(1,Math.round(atkN*.6));let n=0;
      for(let r=0;r<perExtra;r++)for(const t of extra){
        if(n>=cap||!room())break;
        const m=best(x=>x.type===t&&okAtk(x)&&x.power>=(high?60:40)&&x.power<=95)||best(x=>x.type===t&&okAtk(x));
        if(m){take(m,attacks);n++;}
      }
    }
    if(o.includeNormal&&!types.includes('Normal')){
      const normal=(f,plus)=>{if(room()){const m=best(x=>x.type==='Normal'&&okAtk(x)&&f(x),plus);if(m)take(m,attacks);}};
      normal(m=>m.power>0&&m.power<=40&&!m.tags.has('priority'),m=>m.levelup/200);
      normal(m=>m.power>=60&&m.power<=90&&!m.tags.has('multi'));
      if(lvlN>=18)normal(m=>m.power>=100);
    }
    // STAB em degraus de poder, alternando entre os tipos do Pokémon
    const tiers=high?[[46,70],[71,85],[86,100],[101,200]]:[[1,45],[46,65],[66,85],[86,100],[101,200]];
    for(const [lo,hi] of tiers)for(const t of types)if(room()){const m=best(x=>x.type===t&&okAtk(x)&&x.power>=lo&&x.power<=hi);if(m)take(m,attacks);}
    const fill=(list,n,filter,plus)=>{while(list.length<n){const m=best(filter,plus);if(!m)return;take(m,list);}};
    fill(attacks,atkN,m=>types.includes(m.type)&&okAtk(m)&&(!high||m.power>=50));
    fill(attacks,atkN,m=>atkType(m.type)&&okAtk(m));

    /* --- 4) status por nível --- */
    if(statusN>0){
      const anyType=new Set(['status','hazard','screen','pivot','setup-spe']);
      const get=(tag,filter=()=>true)=>{if(statuses.length>=statusN)return;const m=best(x=>x.tags.has(tag)&&okStatus(x)&&!TM_ONLY.has(x.name)&&(statusType(x.type)||anyType.has(tag))&&filter(x));if(m)take(m,statuses);};
      const main=share.Physical===share.Special?['setup-atk','setup-spa']:[share.Physical>share.Special?'setup-atk':'setup-spa'];
      const offensive=P.setups.some(s=>s==='setup-atk'||s==='setup-spa')?main:[];
      const setups=[...offensive,...P.setups.filter(s=>s==='setup-def'||s==='setup-spe')];
      for(const s of setups)if(!statuses.some(m=>m.tags.has(s)))get(s);
      if(statusN>=2&&!statuses.some(m=>m.tags.has('debuff')))get('debuff',m=>statusType(m.type));
      const loop=P.utility.filter(u=>!['protect','priority','drain','recoil','crit','lower'].includes(u));
      for(let i=0;i<3;i++)for(const u of loop)get(u);
      fill(statuses,statusN,m=>okStatus(m)&&!TM_ONLY.has(m.name)&&statusType(m.type)&&!(m.tags.has('debuff')&&statuses.filter(x=>x.tags.has('debuff')).length>=2));
      // sobrou vaga? completa com ataques
      fill(attacks,lvlN-statuses.length,m=>atkType(m.type)&&okAtk(m));
    }
    if(attacks.length+statuses.length<lvlN)warnings.push(`Só ${attacks.length+statuses.length} de ${lvlN} golpes por nível cabem nesses filtros. Libere mais tipos ou afrouxe os limites.`);

    /* --- 5) níveis: do mais fraco ao mais forte --- */
    const weight=m=>m.cat==='Status'
      ?(m.tags.has('debuff')?5:m.tags.has('setup')?45:m.tags.has('heal')?55:m.tags.has('hazard')||m.tags.has('screen')?40:30)
      :Math.min(150,m.power||50)*(m.tags.has('multi')?1.6:1)*(m.type==='Normal'&&!types.includes('Normal')?0.82:1)+(m.tags.has('priority')?-25:0);
    const ordered=[...attacks,...statuses].sort((a,b)=>weight(a)-weight(b));
    const maxLv=Math.max(10,Math.min(100,Number(o.maxLevel)||60)),n=ordered.length,first=Math.min(3,n);
    const learnset=ordered.map((m,i)=>{
      const auto=i<first?1:Math.round(4+((i-first)/Math.max(1,n-first-1))*(maxLv-4));
      const lv=clampN(o.levels?.[m.name],1,100,Math.max(1,auto));
      return {...m,learn:'Lv. '+lv,level:lv};
    }).sort((a,b)=>a.level-b.level);

    /* --- 6) Treino/TM/Tutor --- */
    const tmRoom=()=>tms.length<tmN;
    const manual=extra.length>0,cov=manual?extra:coverageTypes(types).slice(0,Math.max(0,o.coverage)*2);
    const covWanted=manual?extra.length*perExtra:Math.max(0,o.coverage);let covN=0;
    for(let r=0;r<(manual?perExtra:1);r++)for(const t of cov){
      if(covN>=covWanted||!tmRoom())break;
      const m=best(x=>x.type===t&&okAtk(x)&&x.power>=70&&x.power<=(high?130:110)&&(manual||x.tm>=80))||(manual?best(x=>x.type===t&&okAtk(x),x=>x.power/60):null);
      if(m){take(m,tms,{coverage:true});covN++;}
    }
    for(const t of types)if(tmRoom()){const m=best(x=>x.type===t&&okAtk(x)&&x.tm>=40,x=>x.tm/500);if(m)take(m,tms);}
    const okTm=m=>m.cat==='Status'?o.status!=='none'&&okStatus(m):okAtk(m);
    const common=['Protect','Rest','Substitute','Sleep Talk','Facade','Endure','Toxic','Attract'].map(x=>MOVES.find(m=>m.name===x)).filter(Boolean);
    const addCommon=max=>{let c=common.filter(m=>used.has(m.name)).length;for(const m of common){if(!tmRoom()||c>=max)break;if(okTm(m)&&(m.cat==='Status'||atkType(m.type))){take(m,tms);c++;}}};
    addCommon(o.status==='none'?0:Math.max(2,Math.round(tmN*(statusShare>=.4?.5:.3))));
    fill(tms,tmN,m=>m.tm>=100&&okTm(m)&&(m.cat==='Status'?statusShare>=.3&&statusType(m.type):atkType(m.type)),m=>m.tm/500);
    addCommon(common.length);
    fill(tms,tmN,m=>m.tm>0&&okTm(m)&&(m.cat==='Status'?statusType(m.type):atkType(m.type)),m=>m.tm/500);
    if(tms.length<tmN)warnings.push(`Só ${tms.length} de ${tmN} golpes de Treino/TM cabem nesses filtros.`);

    // Tipo sem golpes do lado escolhido: avisa em vez de colocar o outro lado escondido
    if(cats.length===1){
      const side=cats[0]==='Physical'?'físico':'especial';
      for(const t of learn){const k=MOVES.filter(m=>m.type===t&&m.tags.has('atk')&&m.cat===cats[0]&&!m.tags.has('slow')).length;
        if(k<=2)warnings.push(k===0?`${t} não tem golpe ${side} no banco.`:`${t} só tem ${k} ${k===1?'golpe '+side:'golpes '+(side==='físico'?'físicos':'especiais')} no banco.`);}
    }
    return {
      profile:o.profile,types,extraTypes:extra,cats,plan,warnings,
      levelUp:learnset,
      tm:tms.map(m=>({...m,learn:'Training/TM/Tutor'}))
    };
  }
  /* Papel do golpe, para a prévia explicar por que ele entrou */
  function roleOf(m,types){
    const f=Object.values(FUNCS).filter(x=>x.label!=='Contato'&&x.test(m)).map(x=>x.label);
    if(m.cat==='Status')return f[0]||'Utilidade';
    return [types.includes(m.type)?'STAB':m.coverage||m.type!=='Normal'?'Cobertura':'',...f].filter(Boolean).slice(0,2).join(' · ');
  }

  /* ---------- Conversão para o formato do editor ---------- */
  function toEntry(m,lookup){
    const base={name:m.name,type:m.type,category:m.cat,learn:m.learn,power:m.power||0,
      accuracy:m.acc==null?null:Math.min(90,m.acc),accuracyCanonical:m.acc??null,text:''};
    return lookup?{...base,...lookup,learn:m.learn,name:lookup.name||m.name}:base;
  }
  async function resolve(moves,onProgress){
    const L=window.POKEDEX_MOVE_LOOKUP;const out=new Array(moves.length);let done=0;
    const queue=moves.map((m,i)=>[m,i]);
    async function worker(){while(queue.length){const [m,i]=queue.shift();let info=null;
      try{if(L)info=await L.lookup(m.name);}catch(e){}
      const e=toEntry(m,info);delete e.source;out[i]=e;done++;onProgress?.(done,moves.length);}}
    await Promise.all(Array.from({length:6},worker));
    return out;
  }

  /* ---------- Interface ---------- */
  let ui=null;
  let API={};
  function setup(api){API=api||{};}
  const typeOptions=(sel,empty)=>(empty?'<option value="">—</option>':'')+ALL_TYPES.map(t=>`<option ${t===sel?'selected':''}>${t}</option>`).join('');
  const TYPE_COLORS={Normal:'#a8a77a',Fire:'#ee8130',Water:'#6390f0',Electric:'#f7d02c',Grass:'#7ac74c',Ice:'#96d9d6',Fighting:'#c22e28',Poison:'#a33ea1',Ground:'#e2bf65',Flying:'#a98ff3',Psychic:'#f95587',Bug:'#a6b91a',Rock:'#b6a136',Ghost:'#735797',Dragon:'#6f35fc',Dark:'#705746',Steel:'#b7b7ce',Fairy:'#d685ad'};
  function moveChip(m,i,group){
    const tag=m.cat==='Status'?'STATUS':m.cat==='Physical'?'FÍS':'ESP',lock=ui.opts.must.some(x=>key(x.name)===key(m.name));
    const n=esc(m.name);
    return `<div class="mp-move${lock?' locked':''}" style="--t:${TYPE_COLORS[m.type]||'#888'}">
      <input type="checkbox" data-mp-pick="${group}:${i}" ${ui.off.has(m.name)?'':'checked'} aria-label="Incluir ${n}">
      ${group==='lv'?`<label class="mp-lvin"><span>Lv</span><input type="number" min="1" max="100" value="${m.level}" data-mp-level="${n}" aria-label="Nível de ${n}"></label>`:'<span class="mp-lv">TM</span>'}
      <span class="mp-name"><b>${n}</b><em>${esc(roleOf(m,ui.result.types))}</em></span>
      <span class="mp-type">${esc(m.type)}</span><span class="mp-cat ${m.cat.toLowerCase()}">${tag}</span>
      <small>${m.cat==='Status'?'—':(m.power||'—')}${m.acc!=null?` · ${Math.min(90,m.acc)}%`:''}</small>
      <button type="button" class="mp-ico" data-mp-lock="${n}" data-g="${group}" aria-pressed="${lock}" title="${lock?'Soltar':'Fixar: não muda ao sortear de novo'}" aria-label="${lock?'Soltar':'Fixar'} ${n}">${lock?'🔒':'🔓'}</button>
      <button type="button" class="mp-ico" data-mp-swap="${n}" title="Trocar por outro (não usar mais este)" aria-label="Trocar ${n}">⟳</button></div>`;
  }
  const seg=(attr,list,cur)=>`<div class="mp-seg mp-seg-wrap">${Object.entries(list).map(([k,x])=>`<button type="button" class="${k===cur?'on':''}" aria-pressed="${k===cur}" ${attr}="${k}">${x.label}${x.desc?`<small>${x.desc}</small>`:''}</button>`).join('')}</div>`;
  function summary(r){
    const all=[...r.levelUp,...r.tm].filter(m=>!ui.off.has(m.name)),n=c=>all.filter(m=>m.cat===c).length;
    const p=n('Physical'),e=n('Special'),st=n('Status'),atk=all.filter(m=>m.cat!=='Status'&&m.power);
    const by={};all.forEach(m=>by[m.type]=(by[m.type]||0)+1);
    const avg=atk.length?Math.round(atk.reduce((a,m)=>a+m.power,0)/atk.length):0;
    return `<div class="mp-sum"><div class="mp-bar" role="img" aria-label="${p} físicos, ${e} especiais, ${st} de status">${[['physical',p],['special',e],['status',st]].filter(x=>x[1]).map(([k,v])=>`<i class="${k}" style="flex:${v}"></i>`).join('')}</div>
      <div class="mp-sum-n"><span class="physical">Físicos <b>${p}</b></span><span class="special">Especiais <b>${e}</b></span><span class="status">Status <b>${st}</b></span><span>Poder médio <b>${avg||'—'}</b></span></div>
      <div class="mp-sum-t">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([t,v])=>`<span style="--t:${TYPE_COLORS[t]}">${t} ${v}</span>`).join('')}</div>
      ${r.warnings.length?`<ul class="mp-warn">${r.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}</div>`;
  }
  function draw(){
    if(!ui)return;
    const r=ui.result;
    const O=ui.opts,plan=r.plan,box=ui.el.querySelector('.mp-body');
    const fine=Object.keys(O.funcs).length+O.must.length+O.ban.length+(O.minPower?1:0)+(O.maxPower?1:0)+(O.minAcc?1:0);
    box.innerHTML=`
      <div class="mp-row">
        <label class="mp-field"><span>Tipo 1</span><select data-mp="type1">${typeOptions(ui.opts.types[0])}</select></label>
        <label class="mp-field"><span>Tipo 2</span><select data-mp="type2">${typeOptions(ui.opts.types[1]||'',true)}</select></label>
        <label class="mp-field"><span>Nível máx. do último golpe</span><input type="number" min="10" max="100" data-mp="maxLevel" value="${ui.opts.maxLevel}"></label>
      </div>
      <div class="mp-label">ESTILO DE LUTA</div>
      <div class="mp-profiles">${profileButtons(p=>!p.group)}</div>
      <div class="mp-label">ESTRATÉGIA NO TIME</div>
      <div class="mp-profiles">${profileButtons(p=>p.group==='strategy')}</div>
      <div class="mp-label">CATEGORIA DOS ATAQUES</div>
      ${seg('data-mp-cat',CATEGORIES,O.category)}
      <div class="mp-types-help">${O.category==='auto'?`Agora: <b>${r.cats.length===2?'Físico + Especial':r.cats[0]==='Physical'?'só Físico':'só Especial'}</b> (${esc(plan.why)}). Para travar um lado, escolha acima.`:r.cats.length===1?`Vale para tudo: nível, cobertura e Treino/TM. Nenhum ataque ${r.cats[0]==='Physical'?'especial':'físico'} entra, nem boosts que só servem para ele.`:'A proporção vale para os ataques por nível e de Treino/TM, dentro do que os tipos oferecem.'}</div>
      <div class="mp-label">GOLPES DE STATUS</div>
      ${seg('data-mp-status',STATUS_LEVELS,O.status)}
      <div class="mp-label mp-types-label"><span>TIPOS QUE ELE PODE APRENDER</span>
        ${ui.opts.extraTypes.length?'<button type="button" class="btn btn-outline btn-sm" data-mp-act="autoTypes">Voltar ao automático</button>':''}</div>
      <div class="mp-types-help">${ui.opts.extraTypes.length?`Cobertura manual: golpes de ${ui.opts.extraTypes.map(esc).join(', ')}${ui.opts.size==='compact'?' (só Treino/TM no Compacto)':' por nível e por Treino/TM'}.`:'Os tipos dele (STAB) já estão incluídos. Toque em outros tipos para escolher a cobertura à mão; sem escolha, ela é automática.'}</div>
      <div class="mp-types">${ALL_TYPES.map(t=>{const own=ui.opts.types.includes(t),normal=t==='Normal'&&!own;
        const on=own||(normal?ui.opts.includeNormal:ui.opts.extraTypes.includes(t));
        return `<button type="button" class="mp-tchip${on?' on':''}${own?' own':''}" style="--t:${TYPE_COLORS[t]}" data-mp-type="${t}" aria-pressed="${on}" ${own?'disabled title="Tipo do Pokémon (STAB)"':''}>${t}${own?'<small>STAB</small>':''}</button>`;}).join('')}</div>
      <div class="mp-row mp-opts">
        <div class="mp-seg">${Object.entries(SIZES).map(([k,s])=>`<button type="button" class="${k===ui.opts.size?'on':''}" data-mp-size="${k}">${s.label}<small>${k==='custom'?'Você define':`${s.lvl} por nível · ${s.tm} TM`}</small></button>`).join('')}</div>
        ${O.size==='custom'?`<label class="mp-field mp-num"><span>Por nível</span><input type="number" min="1" max="60" data-mp="lvlCount" value="${O.lvlCount}"></label><label class="mp-field mp-num"><span>Treino/TM</span><input type="number" min="0" max="40" data-mp="tmCount" value="${O.tmCount}"></label>`:''}
        ${O.extraTypes.length?`<label class="mp-field mp-num"><span>Golpes por tipo extra</span><input type="number" min="1" max="4" data-mp="perExtra" value="${O.perExtra}"></label>`:''}
        ${ui.opts.extraTypes.length?'':`<label class="mp-field mp-cov"><span>Cobertura automática (outros tipos)</span><input type="range" min="0" max="4" data-mp="coverage" value="${ui.opts.coverage}"><b>${ui.opts.coverage}</b></label>`}
      </div>
      <details class="mp-fine" ${ui.fine?'open':''}><summary>Ajuste fino${fine?` <b>${fine}</b>`:''}<small>Funções, poder, precisão e golpes obrigatórios ou proibidos</small></summary>
        <div class="mp-fine-in">
        <div class="mp-label mp-types-label"><span>FUNÇÕES</span>${Object.keys(O.funcs).length?'<button type="button" class="btn btn-outline btn-sm" data-mp-act="clearFuncs">Limpar</button>':''}</div>
        <div class="mp-types-help">Toque para alternar: <b class="want">✓ quero</b> garante golpes assim, <b class="avoid">✕ evitar</b> tira todos, e sem marca fica por conta do perfil.</div>
        <div class="mp-funcs">${Object.entries(FUNCS).map(([k,f])=>{const v=O.funcs[k]||'';return `<button type="button" class="mp-func ${v}" data-mp-func="${k}" title="${esc(f.tip)}" aria-label="${f.label}: ${v==='want'?'quero':v==='avoid'?'evitar':'automático'}"><i>${v==='want'?'✓':v==='avoid'?'✕':'·'}</i>${f.label}</button>`;}).join('')}</div>
        <div class="mp-row">
          <label class="mp-field mp-num"><span>Poder mínimo</span><input type="number" min="0" max="250" step="5" data-mp="minPower" value="${O.minPower||''}" placeholder="livre"></label>
          <label class="mp-field mp-num"><span>Poder máximo</span><input type="number" min="0" max="250" step="5" data-mp="maxPower" value="${O.maxPower||''}" placeholder="livre"></label>
          <label class="mp-field mp-num"><span>Precisão mínima %</span><input type="number" min="0" max="100" step="5" data-mp="minAcc" value="${O.minAcc||''}" placeholder="livre"></label>
        </div>
        <div class="mp-row mp-names">
          <label class="mp-field"><span>Golpe obrigatório</span><input type="text" list="mpMoveNames" data-mp-add="must" placeholder="Nome em inglês" autocomplete="off"></label>
          <label class="mp-field"><span>Golpe proibido</span><input type="text" list="mpMoveNames" data-mp-add="ban" placeholder="Nome em inglês" autocomplete="off"></label>
          <datalist id="mpMoveNames">${MOVES.map(m=>`<option value="${esc(m.name)}">${m.type} · ${m.cat==='Physical'?'Físico':m.cat==='Special'?'Especial':'Status'}</option>`).join('')}</datalist>
        </div>
        ${O.must.length||O.ban.length?`<div class="mp-funcs">${O.must.map(x=>`<button type="button" class="mp-func want" data-mp-drop="must" data-n="${esc(x.name)}" title="Tirar dos obrigatórios"><i>🔒</i>${esc(x.name)} ×</button>`).join('')}${O.ban.map(x=>`<button type="button" class="mp-func avoid" data-mp-drop="ban" data-n="${esc(x)}" title="Liberar de novo"><i>✕</i>${esc(x)} ×</button>`).join('')}</div>`:''}
      </div></details>
      <div class="mp-preview-head"><b>Prévia · ${r.levelUp.length} por nível · ${r.tm.length} Treino/TM</b>
        <span>${r.cats.map(c=>c==='Physical'?'Físico':'Especial').join(' + ')} · 🔓 fixa o golpe, ⟳ troca só ele</span>
        <button type="button" class="btn btn-outline btn-sm" data-mp-act="reroll">🎲 Sortear de novo</button></div>
      ${summary(r)}
      <div class="mp-cols"><div><div class="mp-label">POR NÍVEL</div><div class="mp-list">${r.levelUp.map((m,i)=>moveChip(m,i,'lv')).join('')}</div></div>
      <div><div class="mp-label">TREINO / TM / TUTOR</div><div class="mp-list">${r.tm.map((m,i)=>moveChip(m,i,'tm')).join('')}</div></div></div>`;
  }
  function profileButtons(filter){
    return Object.entries(PROFILES).filter(([,p])=>filter(p)).map(([k,p])=>`<button type="button" class="mp-profile${k===ui.opts.profile?' on':''}" data-mp-profile="${k}" aria-pressed="${k===ui.opts.profile}"><i>${p.icon}</i><b>${p.label}</b><small>${p.desc}</small></button>`).join('');
  }
  function regen(){
    // redesenhar não pode tirar o foco de quem usa teclado
    const f=document.activeElement,at=f&&ui.el.contains(f)?[...f.attributes].find(a=>a.name.startsWith('data-mp')&&a.name!=='data-mp-act'):null;
    ui.result=generate(ui.opts);draw();
    if(at)[...ui.el.querySelectorAll(`[${at.name}]`)].find(x=>x.getAttribute(at.name)===at.value)?.focus({preventScroll:true});
  }
  function open(options){
    close();
    const el=document.createElement('div');el.className='mp-shade';
    el.innerHTML=`<div class="mp-dialog" role="dialog" aria-modal="true" aria-labelledby="mpTitle">
      <header class="mp-head"><div><span class="eyebrow">POKÉDEX GM · MOVE POOL</span><h2 id="mpTitle">${esc(options.title||'Gerar Move Pool por perfil')}</h2>
      <p>${esc(options.subtitle||'Escolha o perfil e ajuste. Você pode desmarcar o que não quiser antes de aplicar.')}</p></div>
      <button type="button" class="btn btn-outline btn-sm" data-mp-act="close" aria-label="Fechar">✕</button></header>
      <div class="mp-body"></div>
      <footer class="mp-foot"><label class="mp-check"><input type="checkbox" data-mp="replace" ${options.replace?'checked':''}> Substituir os golpes atuais</label>
      <span class="mp-status" role="status"></span>
      <button type="button" class="btn btn-outline" data-mp-act="close">Cancelar</button>
      <button type="button" class="btn btn-primary" data-mp-act="apply">${esc(options.applyLabel||'Adicionar golpes')}</button></footer></div>`;
    document.body.appendChild(el);
    ui={el,options,opts:{types:options.types?.length?options.types:['Normal'],profile:options.profile||guessProfile(options.stats),size:'standard',includeNormal:true,coverage:2,extraTypes:[],maxLevel:options.maxLevel||60,stats:options.stats,seed:Date.now()%100000,
      category:'auto',status:'auto',funcs:{},minPower:0,maxPower:0,minAcc:0,perExtra:1,lvlCount:20,tmCount:12,must:[],ban:[],levels:{}},off:new Set(),fine:false,replace:!!options.replace};
    regen();
    el.addEventListener('click',onClick);el.addEventListener('change',onChange);el.addEventListener('input',onInput);
    el.querySelector('[data-mp-act="apply"]').focus();
  }
  function guessProfile(stats){
    if(!stats)return 'physical';
    const {atk=0,spa=0,def=0,spd=0,spe=0}=stats;const top=Math.max(atk,spa,def,spd,spe);
    if(top===spe&&spe>=Math.max(atk,spa))return 'speed';
    if(top===def||top===spd)return (def+spd)/2>Math.max(atk,spa)+20?'tank':'mixed';
    if(Math.abs(atk-spa)<=10)return 'mixed';
    return atk>spa?'physical':'special';
  }
  function close(){if(ui){ui.el.remove();ui=null;}}
  function selected(){
    const r=ui.result;const pick=[...ui.el.querySelectorAll('[data-mp-pick]')].filter(i=>i.checked).map(i=>i.dataset.mpPick.split(':'));
    return pick.map(([g,i])=>(g==='lv'?r.levelUp:r.tm)[+i]).filter(Boolean);
  }
  function toggleLock(name,group){
    const M=ui.opts.must,i=M.findIndex(x=>x.name===name);
    if(i>=0){M.splice(i,1);delete ui.opts.levels[name];}else M.push({name,group});
  }
  function addName(kind,input){
    const m=MOVES.find(x=>key(x.name)===key(input.value));
    if(!m){input.setCustomValidity(input.value.trim()?'Golpe não encontrado no banco do gerador.':'');input.reportValidity();return;}
    ui.opts.must=ui.opts.must.filter(x=>x.name!==m.name);ui.opts.ban=ui.opts.ban.filter(x=>x!==m.name);
    if(kind==='must'){ui.opts.must.push({name:m.name,group:TM_ONLY.has(m.name)?'tm':'lv'});ui.off.delete(m.name);}else ui.opts.ban.push(m.name);
    regen();
  }
  async function onClick(e){
    const t=e.target;
    if(t===ui.el){close();return;}
    const prof=t.closest('[data-mp-profile]');if(prof){ui.opts.profile=prof.dataset.mpProfile;regen();return;}
    const cat=t.closest('[data-mp-cat]');if(cat){ui.opts.category=cat.dataset.mpCat;regen();return;}
    const stl=t.closest('[data-mp-status]');if(stl){ui.opts.status=stl.dataset.mpStatus;regen();return;}
    const fn=t.closest('[data-mp-func]');if(fn){const k=fn.dataset.mpFunc,v=ui.opts.funcs[k];
      if(!v)ui.opts.funcs[k]='want';else if(v==='want')ui.opts.funcs[k]='avoid';else delete ui.opts.funcs[k];regen();return;}
    const lock=t.closest('[data-mp-lock]');if(lock){toggleLock(lock.dataset.mpLock,lock.dataset.g);regen();return;}
    const swap=t.closest('[data-mp-swap]');if(swap){const n=swap.dataset.mpSwap;ui.opts.must=ui.opts.must.filter(x=>x.name!==n);if(!ui.opts.ban.includes(n))ui.opts.ban.push(n);delete ui.opts.levels[n];regen();return;}
    const drop=t.closest('[data-mp-drop]');if(drop){const k=drop.dataset.mpDrop,n=drop.dataset.n;ui.opts[k]=ui.opts[k].filter(x=>(x.name||x)!==n);regen();return;}
    if(t.closest('.mp-fine > summary')){ui.fine=!ui.el.querySelector('.mp-fine').open;return;}
    const size=t.closest('[data-mp-size]');if(size){ui.opts.size=size.dataset.mpSize;regen();return;}
    const tchip=t.closest('[data-mp-type]');if(tchip&&!tchip.disabled){const ty=tchip.dataset.mpType;
      if(ty==='Normal')ui.opts.includeNormal=!ui.opts.includeNormal;
      else{const x=new Set(ui.opts.extraTypes);x.has(ty)?x.delete(ty):x.add(ty);ui.opts.extraTypes=ALL_TYPES.filter(k=>x.has(k));}
      regen();return;}
    const act=t.closest('[data-mp-act]')?.dataset.mpAct;
    if(act==='close')close();
    else if(act==='autoTypes'){ui.opts.extraTypes=[];regen();}
    else if(act==='clearFuncs'){ui.opts.funcs={};regen();}
    else if(act==='reroll'){ui.opts.seed=(ui.opts.seed*7919+13)%1000003;regen();}
    else if(act==='apply'){
      const moves=selected();if(!moves.length)return;
      const btn=t.closest('button');btn.disabled=true;const status=ui.el.querySelector('.mp-status');
      const entries=await resolve(moves,(d,n)=>{status.textContent=`Traduzindo golpes… ${d}/${n}`;});
      const replace=ui.el.querySelector('[data-mp="replace"]').checked;
      try{await ui.options.onApply?.(entries,{replace,profile:ui.opts.profile,types:ui.result.types,extraTypes:ui.result.extraTypes});}finally{close();}
    }
  }
  function onChange(e){
    const d=e.target.dataset;
    if(d.mpAdd){addName(d.mpAdd,e.target);return;}
    if(d.mpPick){const [g,i]=d.mpPick.split(':'),m=(g==='lv'?ui.result.levelUp:ui.result.tm)[+i];
      if(m){e.target.checked?ui.off.delete(m.name):ui.off.add(m.name);ui.el.querySelector('.mp-sum').outerHTML=summary(ui.result);}return;}
    if(d.mpLevel){ui.opts.levels[d.mpLevel]=clampN(e.target.value,1,100,1);if(!ui.opts.must.some(x=>x.name===d.mpLevel))toggleLock(d.mpLevel,'lv');regen();return;}
    const k=d.mp;if(!k)return;
    if(k==='type1')ui.opts.types=[e.target.value,ui.opts.types[1]].filter(Boolean);
    else if(k==='type2')ui.opts.types=[ui.opts.types[0],e.target.value].filter(Boolean);
    if(k==='type1'||k==='type2')ui.opts.extraTypes=ui.opts.extraTypes.filter(t=>!ui.opts.types.includes(t));
    else if(k==='includeNormal')ui.opts.includeNormal=e.target.checked;
    else if(k==='maxLevel')ui.opts.maxLevel=Math.max(10,Math.min(100,+e.target.value||60));
    else if(k==='lvlCount')ui.opts.lvlCount=clampN(e.target.value,1,60,20);
    else if(k==='tmCount')ui.opts.tmCount=clampN(e.target.value,0,40,12);
    else if(k==='perExtra')ui.opts.perExtra=clampN(e.target.value,1,4,1);
    else if(k==='minPower'||k==='maxPower')ui.opts[k]=clampN(e.target.value,0,250,0);
    else if(k==='minAcc')ui.opts.minAcc=clampN(e.target.value,0,100,0);
    else if(k==='replace'||k==='coverage')return;
    regen();
  }
  function onInput(e){if(e.target.dataset.mpAdd)e.target.setCustomValidity('');if(e.target.dataset.mp==='coverage'){ui.opts.coverage=+e.target.value;regen();}}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ui){e.stopImmediatePropagation();close();}},true);

  /* ---------- Ligação com o editor de espécie ---------- */
  function mergeMoves(current,entries,replace){
    const list=replace?[]:[...(current||[])];
    const have=new Set(list.map(m=>key(m.name)));
    for(const e of entries)if(!have.has(key(e.name))){list.push(e);have.add(key(e.name));}
    const order=m=>/^Lv\.\s*(\d+)/.test(m.learn||'')?+RegExp.$1:999;
    return list.sort((a,b)=>order(a)-order(b));
  }
  function openForEditor(){
    const ed=API.app?.editor;if(!ed)return;
    const s=ed.model;
    open({types:[s.type1,s.type2].filter(Boolean),stats:s.baseStats,maxLevel:suggestMaxLevel(s),
      subtitle:`${s.name||'Novo Pokémon'} · ${[s.type1,s.type2].filter(Boolean).join(' / ')}`,
      onApply:(entries,{replace})=>{
        s.moves=mergeMoves(s.moves,entries,replace);
        API.editorDirty?.();
        (API.refreshEditor||API.renderEditor)?.();
        API.toast?.(`${entries.length} golpe(s) adicionados ao move pool.`,'success');
      }});
  }
  /* ---------- Copiar golpes para as evoluções ---------- */
  function laterStages(s){
    const items=API.app?.items||[];const out=[];const seen=new Set([s.id]);
    let queue=[...(s.evolution?.nextIds||[])];
    // também aceita linhas antigas ligadas só pelo nome
    if(!queue.length&&s.evolution?.next){const n=items.find(x=>x.name===s.evolution.next);if(n)queue.push(n.id);}
    if(!queue.length&&s.evolution?.chainId){
      const stage=Number(s.evolution.stage)||0;
      queue=items.filter(x=>x.evolution?.chainId===s.evolution.chainId&&(Number(x.evolution.stage)||0)>stage).map(x=>x.id);
    }
    while(queue.length){
      const id=queue.shift();if(seen.has(id))continue;seen.add(id);
      const x=items.find(i=>i.id===id);if(!x||x.status==='archived')continue;
      out.push(x);
      for(const n of x.evolution?.nextIds||[])queue.push(n);
      if(!(x.evolution?.nextIds||[]).length&&x.evolution?.next){const n=items.find(i=>i.name===x.evolution.next);if(n)queue.push(n.id);}
    }
    return out;
  }
  async function propagate(){
    const ed=API.app?.editor;if(!ed)return;
    const s=ed.model;const targets=laterStages(s);
    if(!targets.length){API.toast?.('Este Pokémon não tem evoluções ligadas a ele.','warning');return;}
    if(!(s.moves||[]).length){API.toast?.('Adicione golpes antes de copiar para as evoluções.','warning');return;}
    const editable=targets.filter(t=>!t.repository?.sourceOnly);
    const skipped=targets.filter(t=>t.repository?.sourceOnly);
    if(!editable.length){API.toast?.('As evoluções são mantidas por arquivos do Git e não podem ser alteradas aqui.','warning');return;}
    const names=editable.map(t=>t.name).join(', ');
    const replace=document.querySelector('[data-mp-copy-replace]')?.checked;
    if(!confirm(`Copiar ${s.moves.length} golpe(s) de ${s.name||'este Pokémon'} para ${names}?\n\n${replace?'Os golpes atuais das evoluções serão SUBSTITUÍDOS.':'Os golpes que elas já têm continuam; só entram os que faltam.'}`))return;
    const app=API.app;let ok=0;const errors=[];
    for(const t of editable){
      const moves=mergeMoves(replace?[]:t.moves,JSON.parse(JSON.stringify(s.moves)),false);
      try{
        if(app.mode==='demo'){
          const item=app.items.find(i=>i.id===t.id);item.moves=moves;item.revision=(item.revision||1)+1;item.updatedAt=new Date().toISOString();
          if(item.status==='published'&&t.revision===t.publishedRevision){item.publishedRevision=item.revision;app.published=app.published.filter(p=>p.id!==item.id).concat({...JSON.parse(JSON.stringify(item)),notes:''});}
        }else{
          const wasLive=t.status==='published'&&t.revision===t.publishedRevision;
          const res=await app.client.from('pokedex_species').update({moves}).eq('id',t.id).eq('revision',t.revision).select('id').maybeSingle();
          if(res.error)throw res.error;
          if(!res.data)throw Error('foi editado em outra sessão; atualize a Pokédex');
          if(wasLive){const pub=await app.client.rpc('pokedex_publish',{p_id:t.id});if(pub.error)throw Error('golpes salvos, mas não republicado: '+pub.error.message);}
        }
        ok++;
      }catch(e){errors.push(`${t.name}: ${e.message||e}`);}
    }
    if(app.mode==='demo')await API.demoPersist?.();else await API.loadCatalog?.();
    API.render?.();
    if(errors.length)API.toast?.(`Copiado para ${ok}; falhou: ${errors.join(' · ')}`,'error');
    else API.toast?.(`Golpes copiados para ${names}. Salve este Pokémon também para guardar a lista dele.${skipped.length?' (Ignorados por serem do Git: '+skipped.map(x=>x.name).join(', ')+')':''}`,'success');
    injectCopy(true);
  }
  function injectCopy(force){
    const ed=API.app?.editor;const cta=document.querySelector('#editorBody .mp-cta');
    if(!ed||!cta)return;
    const box=document.querySelector('#editorBody .mp-copy');
    const targets=laterStages(ed.model);
    if(!targets.length){box?.remove();return;}
    if(box&&!force)return;box?.remove();
    const names=targets.map(t=>t.name).join(', ');
    cta.insertAdjacentHTML('afterend',`<div class="mp-copy"><div><b>⤵ Mesmos golpes nas evoluções</b><small>Copia a lista de golpes deste Pokémon para <b>${esc(names)}</b>. Os que estiverem publicados são republicados.</small>
      <label class="mp-check"><input type="checkbox" data-mp-copy-replace> Substituir os golpes das evoluções (em vez de só adicionar os que faltam)</label></div>
      <button type="button" class="btn btn-outline" data-mp-copy>Copiar para ${targets.length>1?'as evoluções':esc(targets[0].name)}</button></div>`);
  }
  function suggestMaxLevel(s){
    const lv=Number(s?.evolution?.level)||0;
    return Math.max(50,Math.min(75,lv?lv+25:60));
  }
  function inject(){
    const add=document.querySelector('#editorBody [data-action="addMove"]');
    const section=add?.closest('.form-section')||add?.parentElement;
    if(add&&section&&!section.querySelector('[data-mp-open]')){
      const anchor=section.querySelector(':scope > p')||add;
      anchor.insertAdjacentHTML(anchor===add?'beforebegin':'afterend',`<div class="mp-cta"><div><b>✨ Gerar Move Pool por perfil</b><small>Escolha o estilo (Físico, Especial, Tanque…) ou a estratégia (Bulky, Sweeper, Stall…) e os tipos que ele pode aprender. Os golpes já vêm com níveis.</small></div><button type="button" class="btn btn-primary" data-mp-open>Gerar move pool</button></div>`);
      injectCopy();
    }
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-mp-open]')){e.preventDefault();e.stopPropagation();openForEditor();}
    else if(e.target.closest('[data-mp-copy]')){e.preventDefault();e.stopPropagation();
      const b=e.target.closest('[data-mp-copy]');b.disabled=true;propagate().finally(()=>{b.disabled=false;});}
  },true);
  new MutationObserver(inject).observe(document.documentElement,{childList:true,subtree:true});

  window.POKEDEX_MOVE_PROFILES={setup,laterStages,propagate,PROFILES,SIZES,CATEGORIES,FUNCS,generate,categoryPlan,resolve,open,close,mergeMoves,guessProfile};
})();
