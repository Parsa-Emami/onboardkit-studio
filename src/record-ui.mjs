import {add} from './dom.mjs';
import {KINDS,writeRecord,removeRecord,findRecords,RECORD_LIMIT} from './records.mjs';

// Shared UI for studio records and session-only client feedback. The caller
// provides the persistence boundary; the view never touches browser storage.
export function mountRecords(root,{getRows,setRows,kinds=Object.keys(KINDS),limit=RECORD_LIMIT,onChange=()=>{}}){
  const multi=kinds.length>1;
  root.replaceChildren();
  let editing=null;
  const controls=add(root,'div','','record-controls');
  const category=add(add(controls,'label','','field'),'span','Record type').parentElement;
  const select=add(category,'select');
  if(multi){const o=add(select,'option','All records');o.value='all';}
  for(const k of kinds){const o=add(select,'option',KINDS[k].label);o.value=k;}
  if(!multi)category.hidden=true;
  const searchLabel=add(controls,'label','','field');add(searchLabel,'span','Search records');
  const search=add(searchLabel,'input');search.type='search';search.placeholder='Search by title, status or details';
  const create=add(controls,'button','New record +','primary');create.type='button';
  if(!multi)create.textContent='New '+KINDS[kinds[0]].one+' +';
  const summary=add(root,'p','','muted record-summary');summary.setAttribute('role','status');
  const error=add(root,'p','','warning');error.hidden=true;error.setAttribute('role','alert');
  const editor=add(root,'form','','record-editor card padded');editor.hidden=true;
  const list=add(root,'div','','record-list');
  const report=e=>{error.textContent=e.message||String(e);error.hidden=false;};
  function dismiss(){editing=null;editor.hidden=true;editor.replaceChildren();}
  function start(row=null){
    error.hidden=true;editor.replaceChildren();editing=row?.id??null;editor.hidden=false;
    add(editor,'h3',row?'Edit record':'Create record');
    const typeLabel=add(editor,'label','','field');add(typeLabel,'span','Type');
    const type=add(typeLabel,'select');type.disabled=!!row;
    for(const k of kinds){const option=add(type,'option',KINDS[k].label);option.value=k;}
    type.value=row?.kind??(select.value==='all'?kinds[0]:select.value);
    const fields=add(editor,'div','','record-fields');
    let inputs={},status;
    function draw(){
      fields.replaceChildren();inputs={};const spec=KINDS[type.value];
      const label=add(fields,'label','','field');add(label,'span','Status');
      status=add(label,'select');
      for(const s of spec.states){const option=add(status,'option',s);option.value=s;}
      status.value=row?.status??spec.states[0];
      for(const f of spec.fields){
        const label=add(fields,'label','','field'+(f.multiline?' record-wide':''));add(label,'span',f.label);
        const input=add(label,f.multiline?'textarea':'input');input.required=!!f.required;input.maxLength=f.max;input.dir='auto';
        if(f.multiline)input.rows=4;else input.type=f.input??'text';
        if(f.key==='amount')input.inputMode='decimal';
        input.value=row?.values[f.key]??'';inputs[f.key]=input;
      }
    }
    type.addEventListener('change',draw);draw();
    const actions=add(editor,'div','','dialog-actions');
    const cancel=add(actions,'button','Cancel edit','quiet');cancel.type='button';cancel.addEventListener('click',()=>{dismiss();create.focus();});
    const save=add(actions,'button','Save record','primary');save.type='submit';
    editor.onsubmit=e=>{
      e.preventDefault();error.hidden=true;
      try{
        const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,k==='currency'?v.value.trim().toUpperCase():v.value]));
        const next=writeRecord(getRows(),type.value,values,status.value,{id:editing,limit,kinds});
        setRows(next);select.value=multi?type.value:kinds[0];search.value='';dismiss();render();onChange();create.focus();
      }catch(e){report(e);}
    };
    inputs.title.focus();
  }
  function render(){
    const rows=getRows();const matches=findRecords(rows,select.value,search.value);
    list.replaceChildren();summary.textContent=matches.length+' shown · '+rows.length+' of '+limit+' records';
    create.disabled=rows.length>=limit;
    if(!matches.length)add(list,'p',rows.length?'No records match your filters.':'No records yet. Create your first record.','list-empty');
    for(const row of matches){
      const card=add(list,'article','','card record-card');
      const header=add(card,'div','','record-card-head');
      add(header,'p',KINDS[row.kind].one.toUpperCase(),'overline');add(header,'span',row.status,'tag');
      add(card,'h3',row.values.title).dir='auto';
      for(const f of KINDS[row.kind].fields.filter(f=>f.key!=='title')){
        if(!row.values[f.key])continue;
        const line=add(card,'div','','record-value');add(line,'small',f.label);add(line,'p',row.values[f.key]).dir='auto';
      }
      const actions=add(card,'div','','dialog-actions');
      const edit=add(actions,'button','Edit','quiet');edit.type='button';edit.setAttribute('aria-label','Edit '+row.values.title);edit.addEventListener('click',()=>start(row));
      const del=add(actions,'button','Delete','danger');del.type='button';del.setAttribute('aria-label','Delete '+row.values.title);
      del.addEventListener('click',()=>{
        if(!window.confirm('Delete this record? This cannot be undone.'))return;
        try{setRows(removeRecord(getRows(),row.id));if(editing===row.id)dismiss();render();onChange();create.focus();}catch(e){report(e);}
      });
    }
  }
  create.addEventListener('click',()=>start());
  select.addEventListener('change',()=>{dismiss();render();});
  search.addEventListener('input',render);
  render();
  return {refresh:()=>{dismiss();error.hidden=true;search.value='';select.value=multi?'all':kinds[0];render();},render};
}
