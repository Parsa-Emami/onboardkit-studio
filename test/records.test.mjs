import test from 'node:test';
import assert from 'node:assert/strict';
import {KINDS,writeRecord,removeRecord,normalizeRecords,findRecords,RECORD_LIMIT} from '../src/records.mjs';
import {entry,fresh,parseBook,snapshot,recordExport} from '../src/book.mjs';
import {responseFor,sealResponse,unsealResponse,importResponse} from '../src/response.mjs';
import {seal,unseal} from '../src/handoff.mjs';
const at='2026-12-12T10:00:00.000Z', later='2026-12-12T11:00:00.000Z';
const values=k=>Object.fromEntries(KINDS[k].fields.map(f=>[f.key,f.key==='title'?'Example':'']));
test('all seven record types support create, search, edit, delete with stable identity',()=>{
  for(const k of Object.keys(KINDS)){
    const first=writeRecord([],k,values(k),KINDS[k].states[0],{at});
    const id=first[0].id;
    const second=writeRecord(first,k,{...values(k),title:'Changed'},KINDS[k].states.at(-1),{id,at:later});
    assert.equal(first[0].values.title,'Example');
    assert.equal(second[0].id,id);assert.equal(second[0].created,at);assert.equal(second[0].updated,later);
    assert.equal(findRecords(second,k,'changed').length,1);
    assert.deepEqual(removeRecord(second,id),[]);
  }
});
test('validation rejects invalid fields, duplicates, limit and cross-kind updates',()=>{
  const one=writeRecord([],'task',values('task'),'Open',{at});
  assert.throws(()=>normalizeRecords([one[0],one[0]]));
  assert.throws(()=>normalizeRecords(one,{limit:0}));
  assert.throws(()=>writeRecord(one,'contact',values('contact'),'Active',{id:one[0].id,at}));
  assert.throws(()=>writeRecord([],'task',{...values('task'),due:'2026-02-30'},'Open',{at}));
  assert.throws(()=>writeRecord([],'invoice',{...values('invoice'),amount:'-1',currency:'USD'},'Draft',{at}));
  assert.throws(()=>writeRecord([],'invoice',{...values('invoice'),amount:'20.00'},'Draft',{at}));
  assert.throws(()=>writeRecord([],'task',{...values('task'),title:' '},'Open',{at}));
  assert.throws(()=>removeRecord(one,'missing'));
  assert.equal(RECORD_LIMIT,120);
});
test('v3 migration and v4 backup preserve scoped records without sharing them',()=>{
  const old=fresh();old.version=3;delete old.clients[0].records;
  const b=parseBook(JSON.stringify(old));
  assert.equal(b.version,4);assert.deepEqual(b.clients[0].records,[]);
  const c=b.clients[0];c.records=writeRecord([],'contact',{...values('contact'),detail:'PRIVATE-RECORD'},'Active',{at});
  const other=entry();b.clients.push(other);
  const parsed=parseBook(JSON.stringify(b));
  assert.deepEqual(parsed.clients[0].records,c.records);assert.deepEqual(parsed.clients[1].records,[]);
  assert.doesNotMatch(JSON.stringify(snapshot(c,at)),/PRIVATE-RECORD/);
});
test('response is encrypted, uses a separate protocol, and imports only into matching update',async()=>{
  const c=fresh().clients[0];const s=snapshot(c,at);recordExport(c,s);
  const rows=writeRecord([],'feedback',{title:'Question',detail:'Private response'},'Question',{at});
  const response=responseFor(s,rows), box=await sealResponse(response);
  assert.doesNotMatch(box.file,/Private response|Question/);assert.ok(!box.file.includes(box.key));
  assert.deepEqual(await unsealResponse(box.file,box.key),response);
  const other=await sealResponse(response);
  await assert.rejects(unsealResponse(box.file,other.key));
  await assert.rejects(unseal(box.file,box.key));
  const update=await seal(s);await assert.rejects(unsealResponse(update.file,update.key));
  assert.throws(()=>importResponse(entry(),response),/does not match/);
  c.records=importResponse(c,response);assert.deepEqual(c.records,rows);
  assert.deepEqual(importResponse(c,response),rows);
  const changed=responseFor(s,writeRecord(rows,'feedback',{title:'Changed',detail:''},'Comment',{id:rows[0].id,at:later}));
  assert.throws(()=>importResponse(c,changed),/different content/);
});
test('response rejects unrelated record types and empty responses',()=>{
  const s=snapshot(fresh().clients[0],at);
  assert.throws(()=>responseFor(s,[]));
  assert.throws(()=>responseFor(s,writeRecord([],'task',values('task'),'Open',{at})));
});
