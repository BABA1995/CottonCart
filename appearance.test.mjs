import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function model(name){
  const source=readFileSync('src/app/models/'+name+'.ts','utf8');
  const exports={};
  runInNewContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,{exports});
  return exports;
}
const {initialMode,nextMode}=model('appearance');
const {CatalogWatch}=model('catalog-watch');
const startup=readFileSync('src/index.html','utf8').match(/<script>([\s\S]+?)<\/script>/)[1];
test('first paint matches toggle for saved, missing and invalid settings',()=>{
  for(const stored of ['dark','light','broken',null]) for(const dark of [true,false]){
    const mode=['dark','light'].includes(stored)?stored:dark?'dark':'light';
    const root={dataset:{},classList:{toggle:(key,on)=>assert.deepEqual([key,on],['ion-palette-dark',mode==='dark'])}};
    runInNewContext(startup,{document:{documentElement:root},localStorage:{getItem:()=>stored},matchMedia:()=>({matches:dark})});
    assert.equal(root.dataset.theme,mode);
    assert.equal(initialMode(stored,dark),mode);
    assert.notEqual(nextMode(mode),mode);
    assert.equal(nextMode(nextMode(mode)),mode);
  }
});
test('blocked storage falls back to device preference',()=>{
  const root={dataset:{},classList:{toggle(){}}};
  runInNewContext(startup,{document:{documentElement:root},localStorage:{getItem(){throw Error()}},matchMedia:()=>({matches:true})});
  assert.equal(root.dataset.theme,'dark');
});
test('18 shops and 100 repeated updates keep 18 streams, then detach only removed shops',()=>{
  const watcher=new CatalogWatch(), ids=Array.from({length:18},(_,i)=>String(i));
  let opened=0,closed=0;
  const removed=[];
  const sync=list=>watcher.sync(list,()=>{opened++;return {unsubscribe(){closed++;}}},id=>removed.push(id));
  sync(ids);
  for(let i=0;i<100;i++) sync(ids.reverse());
  assert.deepEqual([opened,closed],[18,0]);
  sync([...ids.slice(1),'new','new']);
  assert.deepEqual([opened,closed],[19,1]);
  assert.deepEqual(removed,['0']);
  watcher.destroy();watcher.destroy();
  assert.equal(closed,19);
});
test('ended streams can restart and empty results release every listener',()=>{
  const watcher=new CatalogWatch();
  let opened=0,removed=0;
  function sync(ids){watcher.sync(ids,()=>({closed:++opened===1,unsubscribe(){}}),()=>removed++);}
  sync(['shop']);sync(['shop']);sync(['shop']);sync([]);
  assert.deepEqual([opened,removed],[2,2]);
});

