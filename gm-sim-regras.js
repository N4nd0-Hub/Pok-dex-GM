/* =========================================================================
   Pokédex GM — contas do simulador (sem tela, testadas em tests/simulador.test.cjs)
   window.POKEDEX_SIM_REGRAS
   ========================================================================= */
((root)=>{
  'use strict';
  const K=['hp','atk','def','spa','spd','spe'],TIPOS=['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
  const chave=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’.]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const cap=s=>String(s||'').split('-').map(w=>w?w[0].toUpperCase()+w.slice(1):'').join(' ');
  /* mesmos pesos da Ficha (BUILDS em arena-survival-v7.js) */
  const ESTILOS={balanced:['Equilibrado',[2,2,2,2,2,2]],attacker:['Físico',[1.5,4,1,.3,1,2.5]],special:['Especial',[1.5,.3,1,4,1,2.5]],speedy:['Veloz',[1,2.5,.6,2.5,.6,4]],tank:['Tanque',[4,1,3,1,3,.5]],bruiser:['Bruto',[3,3.5,2,.5,1.5,.5]]};
  /* 6 pontos por nível a partir do 6, no máximo 3 por nível no mesmo atributo */
  const total=l=>Math.max(0,(l-5)*6),teto=l=>Math.max(0,(l-5)*3),soma=o=>K.reduce((a,k)=>a+(Number(o?.[k])||0),0);
  function pontos(level,estilo){const n=total(level),t=teto(level),w=(ESTILOS[estilo]||ESTILOS.balanced)[1],o=Object.fromEntries(K.map(k=>[k,0]));for(let i=0;i<n;i++){let m=null,v=Infinity;K.forEach((k,j)=>{if(o[k]>=t)return;const q=(o[k]+1)/w[j];if(q<v){v=q;m=k;}});if(!m)break;o[m]++;}return o;}
  /* muda um atributo sem passar do teto nem do que sobra */
  function poe(pts,k,v,level){const o={...pts},livre=total(level)-(soma(o)-(o[k]||0));o[k]=Math.max(0,Math.min(Math.round(Number(v)||0),teto(level),livre));return o;}
  /* outro nível: mantém a proporção dos pontos postos à mão */
  function ajusta(pts,de,para){const a=total(de),b=total(para),t=teto(para),o={};if(!a)return pontos(para,'balanced');let u=0;for(const k of K){o[k]=Math.min(t,Math.floor((pts[k]||0)*b/a));u+=o[k];}const alvo=Math.min(b,Math.round(soma(pts)*b/a));for(let i=0,n=0;u<alvo&&n<4000;i++,n++){const k=[...K].sort((x,y)=>(pts[y]||0)-(pts[x]||0))[i%6];if(o[k]<t){o[k]++;u++;}}return o;}
  const finais=(base,pts,nature,level)=>Object.fromEntries(K.map(k=>[k,Math.max(1,(Number(base?.[k])||0)+(Number(pts?.[k])||0)+(nature===k?level:0))]));
  const nivelDe=m=>{const n=/(?:lv\.?|n[ií]vel)\s*(\d+)/i.exec(m.learn||'');return n?Number(n[1]):0;};
  /* golpes que travam ou derrubam quem usa só entram na escolha automática se não houver nada melhor */
  const RUIM=/^(hyper-beam|giga-impact|blast-burn|frenzy-plant|hydro-cannon|rock-wrecker|roar-of-time|prismatic-laser|eternabeam|meteor-assault|explosion|self-destruct|misty-explosion|final-gambit|memento|focus-punch|last-resort|dream-eater|sky-attack|solar-beam|solar-blade|razor-wind|skull-bash|future-sight|doom-desire|synchronoise|belch|fling|natural-gift|spit-up|steel-roller|burn-up|double-shock|snore|fake-out|first-impression|bide|uproar|chloroblast|mind-blown|steel-beam|sucker-punch|beat-up)$/;
  function escolhe(b,level,pronta){
    const t=(b.tipos||[]).filter(Boolean),st=b.baseStats||{},L=(b.moves||[]).filter(m=>nivelDe(m)<=level);
    const nota=m=>/status/i.test(m.category)?0:(Number(m.power)||0)*(m.accuracy==null?1:Math.min(1,Number(m.accuracy)/90))*(t.includes(m.type)?1.5:1)*((/special/i.test(m.category)?st.spa:st.atk)||50)*(RUIM.test(chave(m.name))?.3:1);
    const D=L.filter(m=>nota(m)>0).sort((a,z)=>nota(z)-nota(a)),out=[];for(const m of D){if(out.length>=4)break;if(!out.some(o=>o.type===m.type))out.push(m);}for(const m of D){if(out.length>=4)break;if(!out.includes(m))out.push(m);}
    const prop=L.find(m=>m.text&&pronta&&!pronta(m.name)&&!out.includes(m)),bons=/^(swords-dance|nasty-plot|dragon-dance|calm-mind|bulk-up|recover|roost|will-o-wisp|toxic|thunder-wave|leech-seed|protect)$/,S=L.filter(m=>/status/i.test(m.category)),s=S.find(m=>bons.test(chave(m.name)))||S[0];if(prop)out.push(prop);else if(s)out.push(s);
    return [...new Set(out.slice(0,5).map(m=>chave(m.name)))];
  }
  const estiloDe=b=>{const s=b?.baseStats;if(!s)return 'balanced';const m=Math.max(...K.map(k=>s[k]||0));return s.spe===m?'speedy':s.atk===m?'attacker':s.spa===m?'special':'tank';};
  /* o que a PokéAPI diz que ele aprende, com os números do dados.json da Ficha: [tipo, p físico | e especial | s status, power, acc, pp, prioridade] */
  function golpeOficial(slug,d,T,learn=''){if(!d)return null;const cat={p:'Physical',e:'Special'}[d[1]]||'Status';return {slug,name:cap(slug),type:T[d[0]],category:cat,power:Number(d[2])||0,accuracy:d[3]?Math.min(90,Number(d[3])):null,priority:Number(d[5])||0,learn};}
  function aprende(p,M,T){const out=[];for(const x of p.moves||[]){let lv=null,tm=false;for(const v of x.version_group_details||[]){const k=v.move_learn_method?.name;if(k==='level-up')lv=v.level_learned_at;else tm=true;}const m=golpeOficial(x.move.name,M.get(x.move.name),T,lv!=null?`Lv. ${lv}`:tm?'TM':'');if(m)out.push(m);}return out.sort((a,b)=>(nivelDe(a)||999)-(nivelDe(b)||999)||a.name.localeCompare(b.name));}
  const mult=(TT,a,tipos)=>(tipos||[]).filter(Boolean).reduce((v,d)=>v*(TT[a]?.[d]??1),1);
  /* -2 (fácil) … 2 (difícil): quem bate mais forte em quem, só pelos tipos */
  function duelo(TT,eu,ele){const f=(a,d)=>Math.max(...a.filter(Boolean).map(t=>mult(TT,t,d)),0),x=f(ele,eu),y=f(eu,ele);return (x>1)-(y>1)+(x<1?-1:0)+(y<1?1:0);}
  /* fortes de cada faixa de BST, para sortear rival: [id, nome, tipos] */
  const RIVAIS=[[360,'133:eevee:0,25:pikachu:3,443:gible:14 8,58:growlithe:1,228:houndour:15 1,66:machop:6,246:larvitar:12 8,120:staryu:2,37:vulpix:1,63:abra:10,92:gastly:13 7,280:ralts:10 17,304:aron:16 12,363:spheal:5 2,403:shinx:3,406:budew:4 7,27:sandshrew:8,41:zubat:7 9,165:ledyba:11 9,440:happiny:0'],[455,'2:ivysaur:4 7,5:charmeleon:1,8:wartortle:2,93:haunter:13 7,444:gabite:14 8,64:kadabra:10,247:pupitar:12 8,67:machoke:6,42:golbat:7 9,281:kirlia:10 17,305:lairon:16 12,364:sealeo:5 2,404:luxio:3,315:roselia:4 7,28:sandslash:8,17:pidgeotto:0 9,148:dragonair:14,184:azumarill:2 17,215:sneasel:15 5,227:skarmory:16 9'],[565,'448:lucario:6 16,94:gengar:13 7,282:gardevoir:10 17,212:scizor:11 16,350:milotic:2,143:snorlax:0,59:arcanine:1,121:starmie:2 10,405:luxray:3,407:roserade:4 7,461:weavile:15 5,472:gliscor:8 9,530:excadrill:8 16,609:chandelure:13 1,700:sylveon:17,663:talonflame:1 9,745:lycanroc-midday:12,778:mimikyu-disguised:13 17,65:alakazam:10,68:machamp:6'],[9999,'445:garchomp:14 8,248:tyranitar:12 15,376:metagross:16 10,149:dragonite:14 9,373:salamence:14 9,635:hydreigon:15 14,706:goodra:14,784:kommo-o:14 6,130:gyarados:2 9,473:mamoswine:5 8,467:magmortar:1,466:electivire:3,464:rhyperior:8 12,462:magnezone:3 16,637:volcarona:11 1,887:dragapult:14 13,839:coalossal:12 1,823:corviknight:9 16,812:rillaboom:4,468:togekiss:17 9']].map(([m,s])=>[m,s.split(',').map(x=>{const [id,n,t]=x.split(':');return {id:Number(id),slug:n,tipos:t.split(' ').map(i=>TIPOS[i])};})]);
  function sorteia(TT,eu,bst,modo,fora,rnd=Math.random){const L=RIVAIS.find(r=>bst<=r[0])[1].filter(r=>r.slug!==fora),n=r=>duelo(TT,eu,r.tipos),P=modo==='facil'?L.filter(r=>n(r)<0):modo==='dificil'?L.filter(r=>n(r)>0):L.filter(r=>n(r)===0),Q=P.length?P:[...L].sort((a,b)=>modo==='facil'?n(a)-n(b):modo==='dificil'?n(b)-n(a):Math.abs(n(a))-Math.abs(n(b))).slice(0,4);return Q[Math.floor(rnd()*Q.length)];}
  const api={K,TIPOS,ESTILOS,RIVAIS,chave,cap,total,teto,soma,pontos,poe,ajusta,finais,nivelDe,escolhe,estiloDe,golpeOficial,aprende,mult,duelo,sorteia};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.POKEDEX_SIM_REGRAS=api;
})(typeof window!=='undefined'?window:globalThis);
