import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DOCS,FIELDS,TASKS,INVOICE_FIELDS,MAX_BACKUP,empty,sample,parseBackup,progress,documentText,exportKit,filename} from '../src/model.mjs';

test('the blank workspace covers the full schema',()=>{
  assert.deepEqual(Object.keys(empty().fields),Object.keys(FIELDS));
  assert.ok(Object.values(empty().fields).every(value=>value===''));
  assert.deepEqual(progress(empty().done),{complete:0,total:6,percent:0});
});
test('example is valid and isolated from later edits',()=>{
  const current=sample();current.fields.client='Changed';
  assert.notEqual(sample().fields.client,current.fields.client);
  assert.equal(progress(sample().done).percent,33);
  assert.deepEqual(parseBackup(JSON.stringify(sample())),sample());
});
test('complete checklist reports 100%; duplicates and unknown IDs cannot inflate it',()=>{
  const all=TASKS.map(([id])=>id);
  assert.deepEqual(progress([...all,all[0],'unknown']),{complete:6,total:6,percent:100});
});
test('invalid and unsupported backups fail closed',()=>{
  for(const input of ['bad JSON','null','[]','{}','{"version":2}',JSON.stringify({...empty(),done:['bad']}),JSON.stringify({...empty(),done:['brief','brief']}),JSON.stringify({...empty(),fields:{project:'Partial'}})]){
    assert.throws(()=>parseBackup(input));
  }
});
test('imports enforce field and file size limits',()=>{
  assert.throws(()=>parseBackup('🚀'.repeat(MAX_BACKUP/4+1)),/64 KB/);
  const s=sample();s.fields.notes='v'.repeat(1101);
  assert.throws(()=>parseBackup(JSON.stringify(s)),/too long/);
});
test('only known fields are imported',()=>{
  const raw=JSON.stringify(sample()).replace('"studio":','"__proto__":{"polluted":true},"unknown":"x","studio":');
  const parsed=parseBackup(raw);
  assert.equal(Object.hasOwn(parsed.fields,'__proto__'),false);
  assert.equal(parsed.fields.unknown,undefined);
  assert.equal({}.polluted,undefined);
});
test('all six exports use the project context but never emit private notes',()=>{
  const s=sample();s.fields.notes='SECRET_MARKER_6369';
  for(const {id} of DOCS){
    const result=documentText(id,s);
    assert.match(result,/Fieldwork web refresh/);
    assert.doesNotMatch(result,/SECRET_MARKER_6369/);
  }
  assert.equal(exportKit(s).split('\n\n---\n\n').length,6);
});
test('portal excludes billing, contact, exclusions and studio notes',()=>{
  const s=sample();
  for(const key of ['terms','contact','exclusions','notes',...INVOICE_FIELDS])s.fields[key]='PRIVATE_'+key;
  assert.doesNotMatch(documentText('portal',s),/PRIVATE/);
  assert.match(documentText('portal',s),/opening hours/);
});
test('agreement and billing worksheets do not represent signed or issued documents',()=>{
  assert.match(documentText('agreement',sample()),/Not a signed agreement/);
  assert.match(documentText('billing',sample()),/Not an issued invoice/);
  assert.throws(()=>documentText('missing',sample()),RangeError);
});
test('first version backups migrate without losing project data',()=>{
  const old=sample();old.version=1;
  for(const field of INVOICE_FIELDS)delete old.fields[field];
  const now=parseBackup(JSON.stringify(old));
  assert.equal(now.version,2);
  assert.equal(now.fields.project,old.fields.project);
  assert.ok(INVOICE_FIELDS.every(key=>now.fields[key]===''));
});
test('invoice-only fields appear in billing draft and no other document',()=>{
  const state=sample();state.fields.invoiceRef='BILL-IDENTIFIER-947';
  assert.match(documentText('billing',state),/BILL-IDENTIFIER-947/);
  for(const {id} of DOCS.filter(x=>x.id!=='billing'))assert.doesNotMatch(documentText(id,state),/BILL-IDENTIFIER-947/);
});
test('four reel documents appear first, with welcome and invoice templates',()=>{
  assert.deepEqual(DOCS.slice(0,4).map(doc=>doc.title),['Client contract','Welcome document','Invoice','Client portal']);
  assert.match(documentText('welcome',sample()),/First step/);
});
test('Markdown output escapes inline scripts, links and heading syntax in user input',()=>{
  const s=sample();s.fields.goal='<script>\n# heading\n[X](https://example.com)';
  const exportText=documentText('portal',s);
  assert.doesNotMatch(exportText,/<script>|^# heading|^\[X\]\(/m);
});
test('export filenames remove path separators and handle non-Latin names',()=>{
  assert.equal(filename('../../CAFÉ / Website 🔗'),'cafe-website');
  assert.equal(filename('پارسا'),'project');
  assert.ok(filename('a'.repeat(200)).length<=50);
});
test('Pages entry is rooted in its repository subdirectory and assets exist',async()=>{
  const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const reader=await readFile(new URL('../client.html',import.meta.url),'utf8');
  for(const [page,entry] of [[html,'app'],[reader,'reader']]){
    assert.match(page,/connect-src 'none'/);
    for(const [attr,path] of [['href','./icon.svg'],['href','./styles.css'],['src','./src/'+entry+'.mjs']]){
      const asset=path.endsWith('.svg')?path:path+'?v='+version;
      assert.ok(page.includes(attr+'="'+asset+'"'),entry+' must reference '+asset);
      await readFile(new URL('../'+path,import.meta.url));
    }
  }
  await readFile(new URL('../.nojekyll',import.meta.url));
  for(const name of ['overview','project','documents','operations','updates']){
    assert.ok(html.includes('data-view="'+name+'"'));
    assert.ok(html.includes('id="view-'+name+'"'));
  }
});
