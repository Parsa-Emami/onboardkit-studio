import {empty,sample,parseBackup} from './model.mjs';
import {normalizeRecords} from './records.mjs';
export const BOOK_KEY='onboardkit:studio:v3';
export const LIMIT=60, MAX_BOOK=8_000_000;
export const PHASES=Object.freeze({planning:'Planning',working:'In progress',review:'In review',delivered:'Delivered'});
export const PUBLIC_FIELDS=Object.freeze({studio:'Prepared by',client:'Client',project:'Project',goal:'Objective',scope:'Scope',deliverables:'Deliverables',milestones:'Timeline',next:'Next step'});
const own=(value,key)=>Object.hasOwn(value,key);
const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value));
const id=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value);
const str=(value,max=1100)=>typeof value==='string'&&value.length<=max;
const fail=()=>{throw new Error('This workspace backup is invalid or unsupported.');};
export function entry(workspace=empty(),at=new Date().toISOString(),uuid=crypto.randomUUID()){
  return {id:uuid,workspace,phase:'planning',note:'',history:[],records:[],updated:at,demo:false};
}
export function fresh(legacy=null){
  const item=entry(legacy||sample());
  if(!legacy){item.demo=true;item.phase='working';item.note='Scope confirmed. Next up: reviewing the design direction and collecting the final menu.';}
  return {version:4,active:item.id,clients:[item]};
}
export function parseBook(input){
  if(typeof input!=='string'||new TextEncoder().encode(input).length>MAX_BOOK)throw new Error('Choose a workspace backup under 8 MB.');
  let raw;try{raw=JSON.parse(input);}catch{fail();}
  if(!obj(raw))fail();
  if(raw.version===1||raw.version===2)return fresh(parseBackup(input));
  if(![3,4].includes(raw.version)||!Array.isArray(raw.clients)||raw.clients.length>LIMIT)fail();
  const seen=new Set();
  const clients=raw.clients.map(c=>{
    if(!obj(c)||!id(c.id)||seen.has(c.id)||!str(c.phase,32)||!own(PHASES,c.phase)||!str(c.note)||!date(c.updated)||typeof c.demo!=='boolean'||!Array.isArray(c.history)||c.history.length>100)fail();
    seen.add(c.id);
    let previous=Infinity;
    const history=c.history.map(h=>{
      if(!obj(h)||!Number.isSafeInteger(h.rev)||h.rev<1||h.rev>=previous||!date(h.at)||(h.sent!==null&&!date(h.sent))||!str(h.note))fail();
      previous=h.rev;
      return {rev:h.rev,at:h.at,sent:h.sent,note:h.note};
    });
    return {id:c.id,workspace:parseBackup(JSON.stringify(c.workspace)),phase:c.phase,note:c.note,history,records:raw.version===3?[]:normalizeRecords(c.records),updated:c.updated,demo:c.demo};
  });
  if(!clients.length&&raw.active!==null||clients.length&&!seen.has(raw.active))fail();
  return {version:4,active:raw.active,clients};
}
export function matchClients(clients,query){
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return clients.filter(c=>{
    const f=c.workspace.fields;
    const all=[f.client,f.project,PHASES[c.phase]].join(' ').toLowerCase();
    return terms.every(t=>all.includes(t));
  });
}
export function snapshot(c,at=new Date().toISOString()){
  return normalizeSnapshot({
    version:1,revision:(c.history[0]?.rev??0)+1,created:at,phase:c.phase,note:c.note.trim(),
    fields:Object.fromEntries(Object.keys(PUBLIC_FIELDS).map(k=>[k,c.workspace.fields[k].trim()]))
  });
}
export function normalizeSnapshot(raw){
  if(!obj(raw)||raw.version!==1||!Number.isSafeInteger(raw.revision)||raw.revision<1||!date(raw.created)||!str(raw.phase,32)||!own(PHASES,raw.phase)||!str(raw.note)||!obj(raw.fields))throw new Error('Unsupported client update.');
  const fields={};
  for(const k of Object.keys(PUBLIC_FIELDS)){
    if(!own(raw.fields,k)||!str(raw.fields[k]))throw new Error('Invalid client update fields.');
    fields[k]=raw.fields[k];
  }
  return {version:1,revision:raw.revision,created:raw.created,phase:raw.phase,note:raw.note,fields};
}
export function recordExport(c,share){
  if(share.revision!==(c.history[0]?.rev??0)+1)throw new Error('Create a fresh update first.');
  c.history=[{rev:share.revision,at:share.created,note:share.note,sent:null},...c.history].slice(0,100);
}
export function toggleSent(c,rev,at=new Date().toISOString()){
  const row=c.history.find(h=>h.rev===rev);
  if(row)row.sent=row.sent?null:at;
}
