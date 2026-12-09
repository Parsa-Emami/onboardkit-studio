import {PUBLIC_FIELDS,PHASES} from './book.mjs';
export const $=id=>document.getElementById(id);
export function add(parent,tag,text='',className=''){
  const node=document.createElement(tag);
  node.textContent=text;
  if(className)node.className=className;
  parent.append(node);
  return node;
}
export const stamp=iso=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(iso));
export function renderSnapshot(root,share){
  root.replaceChildren();
  const f=share.fields;
  const head=add(root,'div','','snapshot-head');
  add(head,'p','UPDATE '+String(share.revision).padStart(2,'0')+' · '+PHASES[share.phase],'overline');
  const title=add(head,'h3',f.project||'Project update');
  title.dir='auto';
  add(head,'p',[f.studio,f.client,stamp(share.created)].filter(Boolean).join(' · '),'muted').dir='auto';
  const next=add(root,'div','','snapshot-note');
  add(next,'h4','What changed');
  add(next,'p',share.note||'No new message included.').dir='auto';
  const grid=add(root,'div','','snapshot-grid');
  for(const key of ['next','goal','scope','deliverables','milestones']){
    if(!f[key])continue;
    const row=add(grid,'article','','snapshot-note');
    add(row,'h4',PUBLIC_FIELDS[key]);
    add(row,'p',f[key]).dir='auto';
  }
}
