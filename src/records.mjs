// Pure, bounded workspace record model. No DOM or storage dependencies.
export const RECORD_LIMIT=120, FEEDBACK_LIMIT=20;
const field=(key,label,max=200,extra={})=>Object.freeze({key,label,max,...extra});
const title=field('title','Title',120,{required:true});
const detail=field('detail','Details',1100,{multiline:true});
const due=field('due','Due date',10,{input:'date'});
const email=field('email','Email',254,{input:'email'});
const amount=field('amount','Amount (decimal)',16,{input:'text'});
const currency=field('currency','Currency (ISO code)',3);
const kind=(label,one,states,fields)=>Object.freeze({label,one,states:Object.freeze(states),fields:Object.freeze(fields)});
export const KINDS=Object.freeze({
  contact:kind('Contacts','contact',['Active','Inactive'],[title,email,detail]),
  task:kind('Tasks','task',['Open','In progress','Done'],[title,detail,due]),
  milestone:kind('Milestones','milestone',['Planned','In progress','Complete'],[title,detail,due]),
  deliverable:kind('Deliverables','deliverable',['Draft','In review','Accepted'],[title,detail,due]),
  invoice:kind('Invoice records','invoice record',['Draft','Sent','Paid','Void'],[title,amount,currency,due,detail]),
  document:kind('Custom documents','document',['Draft','Ready','Archived'],[title,detail]),
  feedback:kind('Client feedback','feedback item',['Question','Change request','Comment'],[title,detail])
});
const own=(o,k)=>Object.hasOwn(o,k);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const timestamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function normalizeRecord(raw){
  if(!object(raw)||!own(KINDS,raw.kind)||!uuid(raw.id)||!timestamp(raw.created)||!timestamp(raw.updated)||raw.updated<raw.created)throw new Error('Invalid record metadata.');
  const spec=KINDS[raw.kind];
  if(!spec.states.includes(raw.status)||!object(raw.values))throw new Error('Invalid record status.');
  const values={};
  for(const f of spec.fields){
    const v=raw.values[f.key];
    if(typeof v!=='string'||v.length>f.max||(f.required&&!v.trim()))throw new Error('Check '+f.label+'.');
    if(v&&f.key==='due'&&!validDate(v))throw new Error('Choose a valid due date.');
    if(v&&f.key==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw new Error('Enter a valid email address.');
    if(v&&f.key==='amount'&&!/^\d{1,12}(\.\d{1,2})?$/.test(v))throw new Error('Use a non-negative decimal amount with up to two decimal places.');
    if(v&&f.key==='currency'&&!/^[A-Z]{3}$/.test(v))throw new Error('Use a three-letter uppercase currency code.');
    values[f.key]=v.trim();
  }
  if(raw.kind==='invoice'&&Boolean(values.amount)!==Boolean(values.currency))throw new Error('Enter both amount and currency, or leave both blank.');
  return {id:raw.id,kind:raw.kind,status:raw.status,values,created:raw.created,updated:raw.updated};
}
export function normalizeRecords(raw,{limit=RECORD_LIMIT,kinds=Object.keys(KINDS)}={}){
  if(!Array.isArray(raw)||raw.length>limit)throw new Error('Record limit exceeded or invalid list.');
  const seen=new Set();
  return raw.map(value=>{
    const row=normalizeRecord(value);
    if(seen.has(row.id)||!kinds.includes(row.kind))throw new Error('Duplicate or unsupported record.');
    seen.add(row.id);return row;
  });
}
export function writeRecord(rows,kind,values,status,{id=null,at=new Date().toISOString(),limit=RECORD_LIMIT,kinds=Object.keys(KINDS)}={}){
  const existing=id===null?null:rows.find(r=>r.id===id);
  if(id!==null&&(!existing||existing.kind!==kind))throw new Error('Record no longer exists.');
  const row=normalizeRecord({id:existing?.id??crypto.randomUUID(),kind,status,values,created:existing?.created??at,updated:at});
  return normalizeRecords(existing?rows.map(r=>r.id===id?row:r):[row,...rows],{limit,kinds});
}
export function removeRecord(rows,id){
  if(!rows.some(r=>r.id===id))throw new Error('Record no longer exists.');
  return rows.filter(r=>r.id!==id);
}
export function findRecords(rows,kind,query=''){
  const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(r=>(kind==='all'||r.kind===kind)&&terms.every(t=>[r.status,...Object.values(r.values)].join(' ').toLowerCase().includes(t)));
}
