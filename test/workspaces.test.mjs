import test from 'node:test';
import assert from 'node:assert/strict';
import {entry,fresh,parseBook,matchClients,snapshot,recordExport,toggleSent,normalizeSnapshot,PUBLIC_FIELDS,LIMIT,MAX_BOOK} from '../src/book.mjs';
import {seal,unseal,FILE_LIMIT} from '../src/handoff.mjs';
import {sample,empty} from '../src/model.mjs';
const at='2026-12-09T12:00:00.000Z';
const a=()=>entry(sample(),at);
test('opening and editing a second workspace does not change the first',()=>{
  const book=fresh();const first=book.clients[0];const next=entry();
  book.clients.push(next);book.active=next.id;
  next.workspace.fields.project='Brand launch';next.note='Second client only';
  recordExport(next,snapshot(next,at));
  const parsed=parseBook(JSON.stringify(book));
  assert.equal(parsed.active,next.id);
  assert.equal(parsed.clients[0].workspace.fields.project,first.workspace.fields.project);
  assert.equal(parsed.clients[0].history.length,0);
  assert.equal(parsed.clients[1].history[0].note,'Second client only');
});
test('legacy single workspace migrates including notes and checklist',()=>{
  const old=sample();old.version=1;for(const k of ['invoiceRef','invoiceDates','invoiceItems','invoiceTotal'])delete old.fields[k];
  const newBook=parseBook(JSON.stringify(old));
  assert.equal(newBook.clients[0].workspace.fields.notes,old.fields.notes);
  assert.deepEqual(newBook.clients[0].workspace.done,old.done);
  assert.equal(newBook.clients[0].demo,false);
});
test('an empty directory round-trips with a null active workspace',()=>{
  const e={version:3,active:null,clients:[]};
  assert.deepEqual(parseBook(JSON.stringify(e)),{...e,version:4});
});
test('duplicate workspace IDs and dangling selections are rejected',()=>{
  const b=fresh();b.clients.push(structuredClone(b.clients[0]));
  assert.throws(()=>parseBook(JSON.stringify(b)));
  b.clients.pop();b.active=crypto.randomUUID();
  assert.throws(()=>parseBook(JSON.stringify(b)));
});
test('old and oversize backup limits are enforced before trusting any data',()=>{
  const b=fresh();b.clients=Array.from({length:LIMIT+1},()=>entry());
  assert.throws(()=>parseBook(JSON.stringify(b)));
  assert.throws(()=>parseBook('x'.repeat(MAX_BOOK+1)),/8 MB/);
});
test('search supports organization, project and stage, but not private notes',()=>{
  const c=a();c.phase='working';c.workspace.fields.notes='hidden-marker';
  assert.equal(matchClients([c],'coffee web progress').length,1);
  assert.equal(matchClients([c],'hidden-marker').length,0);
});
test('snapshot only carries reviewed fields, never internal data or checklist',()=>{
  const c=a();c.workspace.fields.notes='X-PRIVATE-1';c.workspace.fields.terms='X-PRIVATE-2';c.workspace.fields.contact='X-PRIVATE-3';c.workspace.fields.invoiceItems='X-PRIVATE-4';c.note='Share me';
  const share=snapshot(c,at);
  assert.deepEqual(Object.keys(share.fields),Object.keys(PUBLIC_FIELDS));
  assert.doesNotMatch(JSON.stringify(share),/X-PRIVATE/);
  assert.equal(share.note,'Share me');
  assert.ok(!('done' in share)&&!('id' in share));
});
test('exports advance per client; sent status is explicitly reversible',()=>{
  const c=a(), other=a(), share=snapshot(c,at);
  recordExport(c,share);assert.equal(c.history[0].sent,null);
  toggleSent(c,1,at);assert.equal(c.history[0].sent,at);
  toggleSent(c,1);assert.equal(c.history[0].sent,null);
  assert.throws(()=>recordExport(c,share));
  assert.equal(snapshot(c,at).revision,2);assert.equal(snapshot(other,at).revision,1);
});
test('history keeps 100 rows without recycling revision identifiers',()=>{
  const c=a();
  for(let i=0;i<105;i++)recordExport(c,snapshot(c,at));
  assert.equal(c.history.length,100);assert.equal(c.history[0].rev,105);
  assert.equal(snapshot(c,at).revision,106);
});
test('unsupported phase and malformed timestamp are rejected',()=>{
  const c=a();c.phase='constructor';assert.throws(()=>snapshot(c,at));
  c.phase='planning';assert.throws(()=>snapshot(c,'invalid'));
  assert.throws(()=>normalizeSnapshot({version:2}));
});
test('encrypted update roundtrips and does not include readable metadata or key',async()=>{
  const c=a();c.note='مصوبه: بررسی نسخهٔ نهایی';const snap=snapshot(c,at), packaged=await seal(snap);
  assert.match(packaged.key,/^[\w-]{43}$/);
  assert.doesNotMatch(packaged.file,/Fieldwork|مصوبه|planning/);
  assert.ok(!packaged.file.includes(packaged.key));
  assert.deepEqual(await unseal(packaged.file,packaged.key),snap);
});
test('each export has a unique key and IV; wrong customer key does not decrypt',async()=>{
  const x=await seal(snapshot(a(),at)),y=await seal(snapshot(a(),at));
  assert.notEqual(x.key,y.key);assert.notEqual(JSON.parse(x.file).iv,JSON.parse(y.file).iv);
  await assert.rejects(unseal(x.file,y.key),/Could not open/);
});
test('tamper, malformed keys and oversized uploads are rejected',async()=>{
  const {file,key}=await seal(snapshot(a(),at));const box=JSON.parse(file);const cipher=box.cipher;
  box.cipher=(cipher[0]==='A'?'B':'A')+cipher.slice(1);
  await assert.rejects(unseal(JSON.stringify(box),key),/Could not open/);
  await assert.rejects(unseal(file,'weak'),/43-character/);
  await assert.rejects(unseal('x'.repeat(FILE_LIMIT+1),key),/64 KB/);
});
test('empty fields remain private and a safe snapshot stays size bounded',async()=>{
  const c=entry(empty(),at);c.note='🌱'.repeat(500);
  const file=await seal(snapshot(c,at));
  assert.ok(file.file.length<FILE_LIMIT);
  assert.equal((await unseal(file.file,file.key)).fields.client,'');
});
