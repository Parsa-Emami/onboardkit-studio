import {DOCS,FIELDS,TASKS,KEY,INVOICE_FIELDS,parseBackup,progress,documentText,exportKit,filename} from './model.mjs';
import {BOOK_KEY,LIMIT,MAX_BOOK,PHASES,entry,fresh,parseBook,matchClients,snapshot,recordExport,toggleSent} from './book.mjs';
import {seal} from './handoff.mjs';
import {$,add,stamp,renderSnapshot} from './dom.mjs';
import {mountRecords} from './record-ui.mjs';
import {unsealResponse,importResponse,RESPONSE_LIMIT} from './response.mjs';

let book, baseline=null, blocked=false, view='overview', currentDoc='', pendingShare=null, confirmTask=null, toastTimer;
let persistenceProblem='';
try{
  baseline=localStorage.getItem(BOOK_KEY);
  const old=baseline===null?localStorage.getItem(KEY):null;
  book=baseline!==null?parseBook(baseline):fresh(old===null?null:parseBackup(old));
}catch{
  book=fresh();blocked=true;
  persistenceProblem='Saved data could not be read. Changes are temporary until you restore a valid backup. Export this session before leaving.';
}
const selected=()=>book.clients.find(c=>c.id===book.active);
const names=c=>[c.workspace.fields.client.trim()||'Unnamed client',c.workspace.fields.project.trim()||'Untitled project'];
const publicReader=new URL('./client.html',location.href.split('#')[0]).href;
const forms={};
const nav=[...$('views').querySelectorAll('button[data-view]')];
const icons={file:'▤',list:'☷',receipt:'≡',grid:'◈',mail:'✉',calendar:'◷'};
const isClientDoc=id=>['portal','welcome','intake'].includes(id);

function notice(message){
  $('toast').textContent=message;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',3800);
}
function warn(message){
  $('warning').textContent=message;$('warning').hidden=!message;
  $('persist').textContent=message?'Changes not saved':'On this device';
}
function save(restore=false){
  try{
    if(blocked&&!restore)return false;
    if(localStorage.getItem(BOOK_KEY)!==baseline)throw new Error('Another tab changed this studio. Export your current session and reload before saving.');
    const raw=JSON.stringify(book);
    if(new TextEncoder().encode(raw).length>MAX_BOOK)throw new Error('This workspace exceeds the local size limit. Export a backup to preserve your changes.');
    localStorage.setItem(BOOK_KEY,raw);baseline=raw;blocked=false;warn('');return true;
  }catch(error){
    warn(error.name==='QuotaExceededError'?'Browser storage is full. Export a backup before closing.':error.message||'Could not save. Export a backup before closing.');
    return false;
  }
}
window.addEventListener('storage',event=>{
  if((event.key===BOOK_KEY||event.key===null)&&event.newValue!==baseline)warn('Another tab changed this studio. Reload before saving, or export this session first.');
});
function touch(c){c.updated=new Date().toISOString();c.demo=false;save();}
function persistRecords(c,rows){
  if(selected()?.id!==c.id)throw new Error('The selected workspace changed.');
  const previous={records:c.records,updated:c.updated,demo:c.demo};
  Object.assign(c,{records:rows,updated:new Date().toISOString(),demo:false});
  if(!save()){Object.assign(c,previous);throw new Error('Records were not saved. Resolve the storage warning and retry.');}
  refresh();
}
const operations=mountRecords($('operations'),{
  getRows:()=>selected()?.records??[],
  setRows:rows=>{const c=selected();if(!c)throw new Error('Select a workspace first.');persistRecords(c,rows);}
});
function clearResponse(){
  $('response-form').reset();$('response-preview').replaceChildren();$('response-message').textContent='';
}
for(const id of ['response-file','response-key'])$(id).addEventListener('input',()=>{
  $('response-preview').replaceChildren();$('response-message').textContent='';
});
$('response-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const c=selected(),file=$('response-file').files[0],key=$('response-key').value,button=$('import-response');
  if(!c||!file)return;
  button.disabled=true;$('response-message').textContent='';$('response-preview').replaceChildren();
  try{
    if(file.size>RESPONSE_LIMIT)throw new Error('Choose a response under 256 KB.');
    const response=await unsealResponse(await file.text(),key);
    if(selected()!==c||$('response-file').files[0]!==file)return;
    $('response-key').value='';
    const next=importResponse(c,response);
    const count=next.length-c.records.length;
    if(!count){clearResponse();$('response-message').textContent='This response is already in the selected workspace.';return;}
    const preview=$('response-preview');
    add(preview,'h4','Review response · update '+response.revision);
    add(preview,'p','Sender identity is not verified. Confirm the sender through your usual trusted channel.','muted');
    for(const row of response.records){
      add(preview,'strong',row.values.title).dir='auto';add(preview,'p',row.values.detail).dir='auto';
    }
    const approve=add(preview,'button','Import '+count+' new feedback item(s)','primary');approve.type='button';
    approve.addEventListener('click',()=>{
      try{
        if(selected()!==c||!preview.contains(approve))return;
        persistRecords(c,importResponse(c,response));operations.refresh();clearResponse();
        $('response-message').textContent='Feedback imported into this workspace.';
      }catch(e){$('response-message').textContent=e.message;}
    });
  }catch(e){if(selected()===c)$('response-message').textContent=e.message;}
  finally{button.disabled=false;}
});
window.addEventListener('pagehide',clearResponse);
function setView(next,focus=false){
  view=next;
  for(const option of nav){
    const active=option.dataset.view===next;
    if(active)option.setAttribute('aria-current','page');else option.removeAttribute('aria-current');
    $('view-'+option.dataset.view).hidden=!active;
  }
  if(focus){
    const heading=$('view-'+next).querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'nearest'});
  }
}
function renderClients(){
  const list=$('client-list');list.replaceChildren();
  const matches=matchClients(book.clients,$('search-client').value);
  if(!matches.length)add(list,'p',book.clients.length?'No matching workspaces.':'No workspaces yet.','list-empty');
  for(const c of matches){
    const [client,project]=names(c);
    const b=add(list,'button','','client-row');
    if(c.id===book.active)b.setAttribute('aria-current','true');
    const sign=add(b,'span',client.slice(0,2).toUpperCase(),'avatar');
    sign.setAttribute('aria-hidden','true');
    const label=add(b,'span','','client-label');
    add(label,'strong',client).dir='auto';add(label,'small',project).dir='auto';
    const dot=add(b,'span','','stage-dot '+c.phase);
    dot.setAttribute('aria-label',PHASES[c.phase]);
    b.addEventListener('click',()=>{book.active=c.id;save();render();const active=list.querySelector('[aria-current]');active?.focus();});
  }
}
function refresh(){
  const c=selected();if(!c)return;
  const [client,project]=names(c);const p=progress(c.workspace.done), last=c.history[0];
  $('client-caption').textContent=client;
  $('project-title').textContent=project;
  $('hero-text').textContent=c.workspace.fields.goal.trim()||'Get the details out of your head and give your client one clear next step.';
  $('phase-chip').textContent=PHASES[c.phase];$('phase-chip').dataset.phase=c.phase;
  $('example').hidden=!c.demo;
  $('percent').textContent=p.percent+'%';$('progress').value=p.complete;
  $('milestone').textContent=p.complete+' of '+p.total+' steps';
  $('timeline-count').textContent=p.complete+' / '+p.total+' complete';
  $('activity-count').textContent=c.history.length+' '+(c.history.length===1?'update':'updates');
  $('overview-next').textContent=c.workspace.fields.next.trim()||'Set one clear next step.';
  $('overview-last').textContent=last?'Update '+String(last.rev).padStart(2,'0'):'No update prepared';
  $('overview-status').textContent=last?(last.sent?'Marked sent · '+stamp(last.sent):'Prepared · '+stamp(last.at)):'Draft and review an update when you’re ready.';
}
function renderHistory(){
  const list=$('history'), c=selected();list.replaceChildren();
  if(!c?.history.length){add(list,'p','No handoffs prepared yet. The first will appear here after you download it.','list-empty');return;}
  for(const item of c.history){
    const row=add(list,'div','','history-row');
    add(row,'span',String(item.rev).padStart(2,'0'),'num');
    const words=add(row,'div');add(words,'strong',item.note||'Project snapshot').dir='auto';
    add(words,'small',item.sent?'Marked sent '+stamp(item.sent):'Prepared '+stamp(item.at));
    const b=add(row,'button',item.sent?'Undo sent':'Mark sent','quiet');
    b.setAttribute('aria-label',(item.sent?'Undo sent for update ':'Mark sent for update ')+item.rev);
    b.addEventListener('click',()=>{
      toggleSent(c,item.rev);touch(c);refresh();renderHistory();
      $('history').querySelectorAll('button')[[...c.history].findIndex(x=>x.rev===item.rev)]?.focus();
    });
  }
}
function renderChecklist(){
  const list=$('checklist'),c=selected();list.replaceChildren();if(!c)return;
  for(const [index,[id,title,detail]] of TASKS.entries()){
    const row=add(list,'label','','task-row');
    add(row,'span',String(index+1).padStart(2,'0'),'num').setAttribute('aria-hidden','true');
    const text=add(row,'span','','task-copy');
    const roll=add(text,'span','','roll');add(roll,'strong',title);add(roll,'strong',title,'roll-copy').setAttribute('aria-hidden','true');
    add(text,'small',detail);
    const check=add(row,'input');check.type='checkbox';check.checked=c.workspace.done.includes(id);
    check.setAttribute('aria-label',title);
    check.addEventListener('change',()=>{c.workspace.done=check.checked?[...new Set([...c.workspace.done,id])]:c.workspace.done.filter(x=>x!==id);touch(c);refresh();});
  }
}
function render(){
  const c=selected();renderClients();operations.refresh();clearResponse();$('empty').hidden=!!c;$('work').hidden=!c;$('delete-client').disabled=!c;
  if(!c)return;
  for(const [key,input] of Object.entries(forms))input.value=c.workspace.fields[key];
  $('phase').value=c.phase;$('update-note').value=c.note;
  refresh();renderChecklist();renderHistory();setView(view);
}
function docs(){
  const root=$('documents');root.replaceChildren();
  const category=$('doc-filter').value,q=$('search-doc').value.trim().toLowerCase();
  for(const doc of DOCS){
    if(category==='client'&&!isClientDoc(doc.id)||category==='internal'&&isClientDoc(doc.id))continue;
    if(![doc.title,doc.label,doc.detail].join(' ').toLowerCase().includes(q))continue;
    const card=add(root,'article','','card doc');
    add(card,'span',icons[doc.icon],'tile '+doc.color).setAttribute('aria-hidden','true');
    add(card,'p',doc.label,'overline');add(card,'h3',doc.title);add(card,'p',doc.detail,'muted');
    const b=add(card,'button','Preview →','quiet');b.setAttribute('aria-label','Preview '+doc.title);
    b.addEventListener('click',()=>{
      const c=selected();if(!c)return;
      currentDoc=doc.id;$('doc-title').textContent=doc.title;
      $('doc-text').textContent=documentText(currentDoc,c.workspace);$('doc-dialog').showModal();
    });
  }
  if(!root.childElementCount)add(root,'p','No documents match this search.','list-empty');
}
for(const opt of nav)opt.addEventListener('click',()=>setView(opt.dataset.view));
for(const [id,next] of [['jump-update','updates'],['jump-paper','documents'],['overview-paper','documents']])$(id).addEventListener('click',()=>setView(next,true));
for(const [phase,label] of Object.entries(PHASES)){const o=add($('phase'),'option',label);o.value=phase;}
$('phase').addEventListener('change',()=>{const c=selected();c.phase=$('phase').value;touch(c);refresh();renderClients();});
for(const [key,title] of Object.entries(FIELDS)){
  if(key===INVOICE_FIELDS[0])add($('fields'),'h3','Invoice draft details','field-heading');
  const label=add($('fields'),'label','','field');
  add(label,'span',title);
  const short=['studio','client','project','contact','invoiceRef'].includes(key);
  const input=add(label,short?'input':'textarea');input.name=key;input.maxLength=short?120:1100;input.dir='auto';
  if(!short)input.rows=3;
  forms[key]=input;
  input.addEventListener('input',()=>{
    const c=selected();c.workspace.fields[key]=input.value;touch(c);refresh();
    if(key==='client'||key==='project')renderClients();
  });
}
$('update-note').addEventListener('input',()=>{const c=selected();c.note=$('update-note').value;touch(c);refresh();});
$('search-client').addEventListener('input',renderClients);
$('search-doc').addEventListener('input',docs);$('doc-filter').addEventListener('change',docs);
function create(){
  if(book.clients.length>=LIMIT){notice('Workspace limit reached. Export a backup before making room.');return;}
  $('create-form').reset();$('create-client').showModal();
}
$('new-client').addEventListener('click',create);$('empty-new').addEventListener('click',create);
$('create-form').addEventListener('submit',event=>{
  event.preventDefault();
  const payload=new FormData(event.currentTarget), client=payload.get('client').trim(), project=payload.get('project').trim();
  if(!client||!project){notice('Enter both the organization and project names.');return;}
  const c=entry();Object.assign(c.workspace.fields,{client,project});
  book.clients.unshift(c);book.active=c.id;save();
  $('create-client').close();$('search-client').value='';view='project';render();forms.studio.focus();
});
function download(text,name,type='text/plain;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=add(document.body,'a');a.href=url;a.download=name;a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function copy(text){
  // Fallback follows the user action. Never push a key into a public URL.
  try{await navigator.clipboard.writeText(text);notice('Copied.');}
  catch{
    const parent=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body;
    const fallback=add(parent,'textarea',text,'copy-fallback');fallback.readOnly=true;fallback.focus();fallback.select();
    fallback.addEventListener('blur',()=>fallback.remove(),{once:true});notice('Text selected. Copy it with your keyboard.');
  }
}
function exportDoc(all){
  const c=selected();if(!c)return;
  download(all?exportKit(c.workspace):documentText(currentDoc,c.workspace),filename(names(c)[1])+'-'+(all?'onboarding-kit':currentDoc)+'.md','text/markdown;charset=utf-8');
}
$('all-docs').addEventListener('click',()=>exportDoc(true));$('export-doc').addEventListener('click',()=>exportDoc(false));
$('copy-doc').addEventListener('click',()=>copy($('doc-text').textContent));
$('print-doc').addEventListener('click',()=>{
  const print=$('print-sheet');print.replaceChildren();add(print,'h1',$('doc-title').textContent);add(print,'pre',$('doc-text').textContent);
  print.hidden=false;document.body.classList.add('printing');
  try{window.print();}finally{document.body.classList.remove('printing');print.hidden=true;print.replaceChildren();}
});
$('preview-update').addEventListener('click',()=>{
  const c=selected();if(!c)return;
  if(!c.note.trim()&&!c.workspace.fields.next.trim()){notice('Add a client message or next step first.');return;}
  pendingShare={id:c.id,update:snapshot(c)};
  renderSnapshot($('share-preview'),pendingShare.update);
  $('share-error').hidden=true;$('share-ready').hidden=true;$('prepare-share').disabled=false;
  $('share-dialog').showModal();
});
$('prepare-share').addEventListener('click',async()=>{
  const current=pendingShare,c=selected();if(!current||c?.id!==current.id)return;
  const button=$('prepare-share');button.disabled=true;$('share-error').hidden=true;
  try{
    const result=await seal(current.update);
    if(pendingShare!==current||!$('share-dialog').open||selected()?.id!==current.id)return;
    const previous={history:c.history,updated:c.updated,demo:c.demo};
    recordExport(c,current.update);c.updated=new Date().toISOString();c.demo=false;
    if(!save()){Object.assign(c,previous);throw new Error('Update history was not saved. Resolve the storage warning before sharing.');}
    // The file name is intentionally generic: even the attachment name is public to intermediaries.
    download(result.file,'onboardkit-update-'+current.update.revision+'.okit','application/json');
    $('share-key').value=result.key;$('share-ready').hidden=false;
    refresh();renderHistory();
    $('share-key').focus();
  }catch(error){
    if(pendingShare===current){$('share-error').textContent=error.message;$('share-error').hidden=false;button.disabled=false;}
  }
});
$('share-dialog').addEventListener('close',()=>{
  pendingShare=null;$('share-key').value='';$('share-preview').replaceChildren();
  $('share-dialog').querySelector('.copy-fallback')?.remove();
});
$('copy-key').addEventListener('click',()=>copy($('share-key').value));
$('copy-message').addEventListener('click',()=>{
  if(!pendingShare||$('share-ready').hidden)return;
  const r=pendingShare.update.revision;
  copy('Hi,\n\nProject update '+r+' is ready. Open the attached onboardkit-update-'+r+'.okit at '+publicReader+' using the unlock key I send separately.\n\nThanks!');
});
$('manage').addEventListener('click',()=>{$('backup-error').hidden=true;$('data-dialog').showModal();});
$('backup').addEventListener('click',()=>download(JSON.stringify(book,null,2),'onboardkit-workspaces.json','application/json'));
function confirm(text,task){
  confirmTask=task;$('confirm-copy').textContent=text;$('confirm-dialog').returnValue='cancel';$('confirm-dialog').showModal();
}
$('confirm-dialog').addEventListener('close',()=>{
  if($('confirm-dialog').returnValue==='yes'&&confirmTask)confirmTask();
  confirmTask=null;
});
$('restore').addEventListener('click',async()=>{
  const file=$('backup-file').files[0], alert=$('backup-error');alert.hidden=true;
  if(!file){alert.textContent='Choose a JSON backup first.';alert.hidden=false;return;}
  try{
    if(file.size>MAX_BOOK)throw new Error('Backup is too large.');
    const candidate=parseBook(await file.text());
    if(!$('data-dialog').open)return;
    confirm('Replace all '+book.clients.length+' workspaces with '+candidate.clients.length+' from this backup?',()=>{
      const original=book;book=candidate;
      if(!save(true)){book=original;render();return;}
      $('backup-file').value='';$('data-dialog').close();render();notice('Backup restored.');
    });
  }catch(error){alert.textContent=error.message;alert.hidden=false;}
});
$('delete-client').addEventListener('click',()=>{
  const c=selected();if(!c)return;
  confirm('Delete “'+names(c)[1]+'” and its local history? Previously sent files are not revoked.',()=>{
    book.clients=book.clients.filter(item=>item.id!==c.id);book.active=book.clients[0]?.id??null;save();
    $('data-dialog').close();render();notice('Workspace removed.');
  });
});
function setTheme(next){
  document.documentElement.dataset.theme=next;
  $('theme').setAttribute('aria-label','Switch to '+(next==='dark'?'light':'dark')+' theme');
}
try{if(localStorage.getItem(KEY+':theme')==='light')setTheme('light');}catch{}
$('theme').addEventListener('click',()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  setTheme(next);try{localStorage.setItem(KEY+':theme',next);}catch{}
});
warn(persistenceProblem);
render();docs();
