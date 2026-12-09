import {DOCS,FIELDS,TASKS,INVOICE_FIELDS,KEY,MAX_BACKUP,empty,sample,parseBackup,progress,documentText,exportKit,filename} from './model.mjs?v=1.0.0';
const $=id=>document.getElementById(id);
const select=selector=>[...document.querySelectorAll(selector)];
const add=(parent,tag,text,className)=>{
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  if(className)e.className=className;
  parent.append(e); return e;
};
let state=sample(), isExample=true, usable=true, active='overview', currentDoc=null, pending=null, timer;
try {
  const raw=localStorage.getItem(KEY);
  if(raw!==null){state=parseBackup(raw);isExample=false;}
} catch {usable=false;}
function notice(text){
  $('toast').textContent=text;
  clearTimeout(timer); timer=setTimeout(()=>$('toast').textContent='',4000);
}
function save(){
  isExample=false;
  try { localStorage.setItem(KEY,JSON.stringify(state)); usable=true; }
  catch { usable=false; }
  $('storage').textContent=usable?'Saved on device':'Not saved · export backup';
}
function refresh(){
  const f=state.fields, p=progress(state.done);
  $('project-name').textContent=f.project.trim() || 'Untitled project';
  $('client-name').textContent=f.client.trim() || 'No client added yet';
  $('project-badge').textContent=isExample?'Example workspace':'Your workspace';
  $('progress').max=p.total; $('progress').value=p.complete;
  $('progress').textContent=p.complete+' of '+p.total;
  $('percentage').textContent=p.percent+'%';
  $('count').textContent=p.complete+' of '+p.total+' complete';
  $('portal-title').textContent=f.project.trim() || 'Project portal';
  $('portal-byline').textContent=(f.studio.trim() || 'Your studio')+' / '+(f.client.trim() || 'Client');
  $('portal-content').replaceChildren();
  for(const [title,key] of [['Project goal','goal'],['Scope','scope'],['Deliverables','deliverables'],['Timeline','milestones'],['Your next step','next']]){
    const card=add($('portal-content'),'article');
    add(card,'h4',title); add(card,'p',f[key].trim() || 'Not yet confirmed');
  }
}
const tabButtons=select('[role="tab"]');
function openView(view, focus=false){
  if(!tabButtons.some(tab=>tab.dataset.view===view))return;
  active=view;
  for(const tab of tabButtons){
    const chosen=tab.dataset.view===view;
    tab.setAttribute('aria-selected',String(chosen)); tab.tabIndex=chosen?0:-1;
    $(tab.getAttribute('aria-controls')).hidden=!chosen;
  }
  if(focus) $('tab-'+view).focus();
}
for(const tab of tabButtons){
  tab.addEventListener('click',()=>openView(tab.dataset.view));
  tab.addEventListener('keydown',event=>{
    const index=tabButtons.indexOf(tab);
    const key=event.key;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
    event.preventDefault();
    const next=key==='Home'?0:key==='End'?tabButtons.length-1:(index+(key==='ArrowLeft'?-1:1)+tabButtons.length)%tabButtons.length;
    openView(tabButtons[next].dataset.view,true);
  });
}
select('[data-go]').forEach(button=>button.addEventListener('click',()=>{
  openView(button.dataset.go,true); $('tab-'+active).scrollIntoView({block:'nearest'});
}));
const fields={};
for(const [key,labelText] of Object.entries(FIELDS)){
  if(key===INVOICE_FIELDS[0]){
    const h=add($('form'),'h4','Invoice details','field-group');
    add(h,'small','Optional. These fields appear only in the draft invoice.');
  }
  const label=add($('form'),'label',undefined,'field');
  add(label,'span',labelText);
  const input=add(label,['studio','client','project','contact'].includes(key)?'input':'textarea');
  input.name=key; input.maxLength=input.tagName==='INPUT'?120:1100;
  if(input.tagName==='TEXTAREA')input.rows=key==='notes'?2:3;
  if(key==='notes')add(label,'small','Included only in your JSON backup, never in client documents.','hint');
  fields[key]=input;
  input.addEventListener('input',()=>{state.fields[key]=input.value;save();refresh();});
}
$('form').addEventListener('submit',event=>event.preventDefault());
const checks={};
for(const [id,title,detail] of TASKS){
  const label=add(add($('tasks'),'li'),'label');
  const input=add(label,'input');input.type='checkbox';checks[id]=input;
  const words=add(label,'span');add(words,'strong',title);add(words,'small',detail);
  input.addEventListener('change',()=>{
    state.done=input.checked?[...new Set([...state.done,id])]:state.done.filter(value=>value!==id);
    save();refresh();
  });
}
function hydrate(){
  for(const key of Object.keys(fields))fields[key].value=state.fields[key];
  for(const key of Object.keys(checks))checks[key].checked=state.done.includes(key);
  refresh();
}
const glyphs={file:'▤',list:'☷',receipt:'≡',grid:'⊞',mail:'✉',calendar:'□'};
for(const doc of DOCS){
  const card=add($('documents'),'article',undefined,'card doc');
  const icon=add(card,'span',glyphs[doc.icon],'doc-icon '+doc.color);icon.setAttribute('aria-hidden','true');
  add(card,'p',doc.label,'kicker');add(card,'h3',doc.title);add(card,'p',doc.detail,'muted');
  const button=add(card,'button','Preview ↗','btn secondary');button.type='button';button.setAttribute('aria-label','Preview '+doc.title);
  button.addEventListener('click',()=>{
    currentDoc=doc.id;$('doc-title').textContent=doc.title;$('doc-text').textContent=documentText(doc.id,state);
    $('document-dialog').showModal();
  });
}
function download(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=add(document.body,'a'); link.href=url;link.download=name;link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const slug=()=>filename(state.fields.project);
function docDownload(id){
  download(documentText(id,state),slug()+'-'+id+'.md','text/markdown;charset=utf-8');
}
$('download-doc').addEventListener('click',()=>docDownload(currentDoc));
$('copy-doc').addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText(documentText(currentDoc,state));
    $('copy-doc').textContent='Copied';
    setTimeout(()=>$('copy-doc').textContent='Copy',1300);
  } catch {
    const range=document.createRange();range.selectNodeContents($('doc-text'));
    window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(range);
    $('copy-doc').textContent='Selected · copy manually';
    setTimeout(()=>$('copy-doc').textContent='Copy',2300);
  }
});
$('print-portal').addEventListener('click',()=>window.print());
$('print-doc').addEventListener('click',()=>{
  const sheet=$('print-sheet'), text=documentText(currentDoc,state);
  sheet.replaceChildren();
  for(const block of text.trim().split('\n\n')){
    if(block.startsWith('## ')) {
      const [heading,...rest]=block.slice(3).split('\n');
      add(sheet,'h2',heading);
      if(rest.length)add(sheet,'p',rest.join('\n'));
    } else if(block.startsWith('# ')) add(sheet,'h1',block.slice(2));
    else add(sheet,'p',block.replace(/^\*\*(.*?)\*\*$/s,'$1'));
  }
  sheet.hidden=false;
  document.body.classList.add('print-document');
  try { window.print(); } finally {
    document.body.classList.remove('print-document');sheet.hidden=true;
  }
});
select('[data-action]').forEach(button=>button.addEventListener('click',()=>{
  if(button.dataset.action==='kit')download(exportKit(state),slug()+'-onboarding-kit.md','text/markdown;charset=utf-8');
  else docDownload('portal');
}));
$('settings').addEventListener('click',()=>{$('import-error').hidden=true;$('data-dialog').showModal();});
$('backup').addEventListener('click',()=>download(JSON.stringify(state,null,2)+'\n',slug()+'-onboardkit.json','application/json'));
const confirmation=$('confirm-dialog');
function confirmReplace(next,message){
  pending={next,message};
  confirmation.returnValue='cancel';
  confirmation.showModal();
}
confirmation.addEventListener('close',()=>{
  if(confirmation.returnValue==='replace'&&pending){
    const {next,message}=pending; state=next;save();hydrate();$('data-dialog').close();notice(message);
    $('import-file').value='';$('load-import').disabled=true;
  }
  pending=null;
});
$('clear').addEventListener('click',()=>confirmReplace(empty(),'Workspace cleared.'));
$('load-example').addEventListener('click',()=>confirmReplace(sample(),'Example loaded.'));
$('import-file').addEventListener('change',()=>{$('load-import').disabled=!$('import-file').files.length;});
$('load-import').addEventListener('click',async()=>{
  const button=$('load-import'), file=$('import-file').files[0];
  if(!file)return;
  button.disabled=true;
  $('import-error').hidden=true;
  try{
    if(file.size>MAX_BACKUP)throw new Error('The backup must be 64 KB or less.');
    const next=parseBackup(await file.text());
    if($('data-dialog').open)confirmReplace(next,'Backup restored.');
  }catch(error){$('import-error').hidden=false;$('import-error').textContent=error.message;}
  finally{button.disabled=!$('import-file').files.length;}
});
function theme(next){
  document.documentElement.dataset.theme=next;
  $('theme').setAttribute('aria-label','Switch to '+(next==='dark'?'light':'dark')+' theme');
  $('theme').textContent=next==='dark'?'☀':'☾';
  document.querySelector('meta[name="theme-color"]').content=next==='dark'?'#111121':'#f5f4fb';
}
try {if(localStorage.getItem(KEY+':theme')==='light')theme('light');} catch {}
$('theme').addEventListener('click',()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';theme(next);
  try{localStorage.setItem(KEY+':theme',next);}catch{}
});
$('storage').textContent=usable?'Local workspace':'Storage unavailable · export backup';
hydrate();
