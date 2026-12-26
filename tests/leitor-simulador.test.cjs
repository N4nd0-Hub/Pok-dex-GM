"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),raiz=path.join(__dirname,"..");
const le=f=>fs.readFileSync(path.join(raiz,f),"utf8"),html=le("index.html");
test("página carrega visual, leitor e simulador, e os arquivos existem",()=>{
  for(const f of ["gm-arte.js","gm-leitor.js","gm-simulador.js","gm-visual.css"]){assert.ok(html.includes("./"+f+"?v="),f);assert.ok(fs.existsSync(path.join(raiz,f)));}
  for(const m of le("gm-visual.css").matchAll(/url\((assets\/[^)]+)\)/g))assert.ok(fs.existsSync(path.join(raiz,m[1])),m[1]);
});
test("todo id usado pelo painel continua na página",()=>{
  for(const id of ["sidebar","crumb","navCount","roleBadge","sessionBtn","connectionState","sysLed","sidebarHint","footMode","statTotal","statPublished","statDrafts","statForms","heroSection","metrics","catalogPanel","gmWorkbench","sectionTitle","catalogGrid","typeFilters"])assert.equal(html.split(`id="${id}"`).length-1>=1,true,id);
});
test("simulador só usa a página isolada da Ficha",()=>{assert.match(le("gm-simulador.js"),/\?sim=1/);assert.doesNotMatch(le("gm-simulador.js"),/supabase/i);});
