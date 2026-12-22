const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};
const ctx=vm.createContext({window,document:{addEventListener(){},documentElement:{}},MutationObserver:class{observe(){}},console});
for(const f of ['move-pool-data.js','move-profiles.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
const M=window.POKEDEX_MOVE_PROFILES;
const all=r=>[...r.levelUp,...r.tm],n=(r,c)=>all(r).filter(m=>m.cat===c).length;
const near={atk:80,spa:82,def:70,spd:70,spe:70};
const gen=o=>M.generate({types:['Bug'],extraTypes:['Psychic','Fairy'],stats:near,profile:'lead',size:'full',...o});

test('"Só físico" e "Só especial" valem em todos os perfis, tamanhos e para TM',()=>{
  for(const profile of Object.keys(M.PROFILES))for(const size of ['compact','standard','full'])for(let seed=1;seed<8;seed++){
    assert.equal(n(gen({profile,size,seed,category:'special'}),'Physical'),0,`${profile}/${size}`);
    assert.equal(n(gen({profile,size,seed,category:'physical'}),'Special'),0,`${profile}/${size}`);
  }
});
test('Boosts e debuffs do lado errado não entram',()=>{
  for(let seed=1;seed<25;seed++){
    const sp=all(gen({profile:'sweeper',category:'special',seed})).map(m=>m.name);
    for(const x of ['Swords Dance','Dragon Dance','Bulk Up','Leer','Screech'])assert.ok(!sp.includes(x),x);
    const ph=all(gen({profile:'sweeper',category:'physical',seed})).map(m=>m.name);
    for(const x of ['Nasty Plot','Calm Mind','Metal Sound'])assert.ok(!ph.includes(x),x);
  }
});
test('Proporções: mais físico e mais especial pendem para o lado pedido',()=>{
  const o={types:['Water','Dragon'],extraTypes:['Ice','Electric'],profile:'mixed'};
  const a=gen({...o,category:'morePhysical'}),b=gen({...o,category:'moreSpecial'});
  assert.ok(n(a,'Physical')>n(a,'Special')&&n(a,'Special')>0);
  assert.ok(n(b,'Special')>n(b,'Physical')&&n(b,'Physical')>0);
});
test('Funções: quero garante, evitar remove (inclusive de TM)',()=>{
  const r=gen({types:['Water'],category:'physical',funcs:{priority:'want',hazard:'want',protect:'avoid',pivot:'avoid'}});
  assert.ok(all(r).some(M.FUNCS.priority.test));assert.ok(all(r).some(M.FUNCS.hazard.test));
  assert.ok(!all(r).some(M.FUNCS.protect.test));assert.ok(!all(r).some(M.FUNCS.pivot.test));
});
test('Limites de poder e precisão, e nenhum status',()=>{
  const r=gen({types:['Fire'],minPower:60,maxPower:90,minAcc:90,status:'none',profile:'support'});
  assert.equal(n(r,'Status'),0);
  assert.ok(all(r).length>10&&all(r).every(m=>m.power>=60&&m.power<=90&&(m.acc==null||m.acc>=90)));
});
test('Fixados entram sempre; proibidos nunca; trocar um não embaralha o resto',()=>{
  const r=gen({category:'special',seed:5});
  const out=r.levelUp.find(m=>m.cat==='Special').name;
  const s=gen({category:'special',seed:5,ban:[out],must:[{name:'X-Scissor',group:'lv'}],levels:{'X-Scissor':33}});
  assert.ok(!all(s).some(m=>m.name===out));
  assert.equal(s.levelUp.find(m=>m.name==='X-Scissor').level,33);
  const kept=all(r).filter(m=>all(s).some(x=>x.name===m.name)).length;
  assert.ok(kept>=all(r).length-6,`mantidos ${kept}/${all(r).length}`);
});
test('Quantidades personalizadas e sem golpes repetidos',()=>{
  const r=gen({types:['Normal','Water'],size:'custom',lvlCount:9,tmCount:5});
  assert.equal(r.levelUp.length,9);assert.equal(r.tm.length,5);
  for(const profile of Object.keys(M.PROFILES)){const x=all(gen({profile})).map(m=>m.name);assert.equal(new Set(x).size,x.length);}
});
test('Normal desligado não traz ataques Normal; tipo sem golpe do lado avisa',()=>{
  const r=gen({category:'physical',includeNormal:false});
  assert.ok(!all(r).some(m=>m.type==='Normal'&&m.cat!=='Status'));
  assert.ok(r.warnings.some(w=>w.startsWith('Fairy')));
});
