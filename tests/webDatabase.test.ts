import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWebDatabase } from '../src/webDatabase';
import { repository } from '../src/repository';
function storage(){
  const data=new Map<string,string>();let fail=false;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>{if(fail)throw Error('Quota');data.set(k,String(v));},
    removeItem:(k:string)=>data.delete(k),
  }});
  return {data,fail:()=>{fail=true;}};
}
test('web repository persists deliveries, preserves undone history during corrections and reopens',()=>{
  storage();let r=repository(createWebDatabase('test'));
  r.saveMatch({id:'m'} as any);
  r.appendEvent('m',{type:'ball',kind:'run',runs:1});
  r.appendEvent('m',{type:'ball',kind:'run',runs:4});
  r.undoDelivery('m');
  assert.equal(r.loadEvents('m').length,1);
  r.reviseEvents('m',[{type:'ball',kind:'run',runs:6}],'Correction');
  r=repository(createWebDatabase('test'));
  assert.deepEqual(r.loadEvents('m').map(e=>e.event),[{type:'ball',kind:'run',runs:6}]);
  const archive=r.snapshot('m');
  assert.equal(archive.matches[0].events.length,3);
  assert.equal(archive.matches[0].events.filter(e=>e.undone).length,2);
  r.undo('m');assert.equal(r.loadEvents('m').length,0);
});
test('transaction rollback, failed persistence and stale windows cannot silently damage saved data',()=>{
  const s=storage();const a=createWebDatabase('test');
  a.execSync('BEGIN IMMEDIATE');a.runSync('INSERT INTO matches(id,data) VALUES (?,?)','m','{}');a.execSync('ROLLBACK');
  assert.equal(a.getAllSync('SELECT data FROM matches').length,0);
  a.runSync('INSERT INTO matches(id,data) VALUES (?,?)','m','{}');
  const b=createWebDatabase('test');a.runSync('INSERT INTO matches(id,data) VALUES (?,?)','n','{}');
  assert.throws(()=>b.runSync('INSERT INTO matches(id,data) VALUES (?,?)','stale','{}'),/another window/);
  s.fail();
  a.execSync('BEGIN IMMEDIATE');a.runSync('UPDATE matches SET data=? WHERE id=?','changed','m');
  assert.throws(()=>a.execSync('COMMIT'),/not saved/);
  assert.deepEqual(a.getAllSync('SELECT data FROM matches WHERE id=?','m'),[{data:'{}'}]);
});
test('corrupted browser data is retained and never silently replaced',()=>{
  const s=storage();s.data.set('boundary-web-db:test','broken');
  assert.throws(()=>createWebDatabase('test'),/not been reset/);
  assert.equal(s.data.get('boundary-web-db:test'),'broken');
});
