// Response envelopes deliberately use a different format and AAD from updates.
// Fresh key per response, no sender authentication or automatic delivery.
import {normalizeRecords,FEEDBACK_LIMIT} from './records.mjs';
import {normalizeSnapshot} from './book.mjs';
export const RESPONSE_LIMIT=262144;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const aad=encoder.encode('OnboardKit|ClientResponse|1|A256GCM');
const to64=bytes=>{
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const from64=value=>{
  if(typeof value!=='string'||!value.length||value.length>RESPONSE_LIMIT||!/^[A-Za-z0-9_-]+$/.test(value))throw new Error();
  const bytes=Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(to64(bytes)!==value)throw new Error();return bytes;
};
const validDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
export function responseFor(update,rows){
  const s=normalizeSnapshot(update);
  return normalizeResponse({version:1,revision:s.revision,at:s.created,client:s.fields.client,project:s.fields.project,studio:s.fields.studio,records:rows});
}
export function normalizeResponse(raw){
  if(!raw||raw.version!==1||!Number.isSafeInteger(raw.revision)||raw.revision<1||!validDate(raw.at))throw new Error('Invalid response reference.');
  const result={version:1,revision:raw.revision,at:raw.at};
  for(const k of ['client','project','studio']){
    if(typeof raw[k]!=='string'||raw[k].length>1100)throw new Error('Invalid response identity.');
    result[k]=raw[k];
  }
  result.records=normalizeRecords(raw.records,{limit:FEEDBACK_LIMIT,kinds:['feedback']});
  if(!result.records.length)throw new Error('Add feedback before sharing.');
  return result;
}
export function importResponse(workspace,raw){
  const s=normalizeResponse(raw),f=workspace.workspace.fields;
  if(['client','project','studio'].some(k=>f[k].trim()!==s[k])||!workspace.history.some(h=>h.rev===s.revision&&h.at===s.at))throw new Error('This response does not match a recorded update for the selected workspace.');
  const existing=workspace.records??[];
  const fresh=s.records.filter(row=>{
    const prior=existing.find(r=>r.id===row.id);
    if(!prior)return true;
    if(JSON.stringify(prior)!==JSON.stringify(row))throw new Error('A feedback ID already exists with different content. Resolve manually.');
    return false;
  });
  return normalizeRecords([...fresh,...existing]);
}
export async function sealResponse(raw){
  const data=encoder.encode(JSON.stringify(normalizeResponse(raw)));
  const api=crypto.subtle,key=await api.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=new Uint8Array(await api.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,data));
  const file=JSON.stringify({format:'onboardkit-client-response',version:1,iv:to64(iv),cipher:to64(cipher)});
  if(encoder.encode(file).length>RESPONSE_LIMIT)throw new Error('Response is too large. Shorten the feedback.');
  return {file,key:to64(new Uint8Array(await api.exportKey('raw',key)))};
}
export async function unsealResponse(file,unlock){
  if(typeof file!=='string'||encoder.encode(file).length>RESPONSE_LIMIT)throw new Error('Choose a response under 256 KB.');
  try{
    const box=JSON.parse(file);
    if(box?.format!=='onboardkit-client-response'||box.version!==1||typeof unlock!=='string'||unlock.trim().length!==43)throw new Error();
    const iv=from64(box.iv),secret=from64(unlock.trim()),cipher=from64(box.cipher);
    if(iv.length!==12||secret.length!==32||cipher.length<16)throw new Error();
    const api=crypto.subtle,key=await api.importKey('raw',secret,'AES-GCM',false,['decrypt']);
    return normalizeResponse(JSON.parse(decoder.decode(await api.decrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,cipher))));
  }catch{throw new Error('Could not open this response. Check the file and its separate unlock key.');}
}
