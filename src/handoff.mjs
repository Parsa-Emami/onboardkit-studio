import {normalizeSnapshot} from './book.mjs';
export const FILE_LIMIT=65536;
const mode='AES-GCM', encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
const aad=encoder.encode('OnboardKit|ClientUpdate|1|A256GCM');
function encode(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decode(data){
  if(typeof data!=='string'||!/^[A-Za-z0-9_-]+$/.test(data)||data.length>FILE_LIMIT)throw new Error('Invalid update encoding.');
  const bytes=Uint8Array.from(atob(data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(encode(bytes)!==data)throw new Error('Invalid update encoding.');
  return bytes;
}
function subtle(){
  if(!globalThis.crypto?.subtle)throw new Error('Encrypted updates need HTTPS or localhost.');
  return globalThis.crypto.subtle;
}
export async function seal(snapshot){
  const api=subtle();
  const data=encoder.encode(JSON.stringify(normalizeSnapshot(snapshot)));
  const key=await api.generateKey({name:mode,length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=new Uint8Array(await api.encrypt({name:mode,iv,additionalData:aad,tagLength:128},key,data));
  const file=JSON.stringify({format:'onboardkit-client-update',version:1,iv:encode(iv),cipher:encode(cipher)});
  if(encoder.encode(file).length>FILE_LIMIT)throw new Error('This update is too large. Shorten the message or project details.');
  return {key:encode(new Uint8Array(await api.exportKey('raw',key))),file};
}
export async function unseal(file,unlock){
  const api=subtle();
  if(typeof file!=='string'||encoder.encode(file).length>FILE_LIMIT)throw new Error('Choose an update file under 64 KB.');
  if(typeof unlock!=='string'||unlock.trim().length!==43)throw new Error('Paste the 43-character unlock key from your studio.');
  try{
    const box=JSON.parse(file);
    if(box?.format!=='onboardkit-client-update'||box.version!==1)throw new Error();
    const iv=decode(box.iv), secret=decode(unlock.trim()), cipher=decode(box.cipher);
    if(iv.length!==12||secret.length!==32||cipher.length<16)throw new Error();
    const key=await api.importKey('raw',secret,mode,false,['decrypt']);
    return normalizeSnapshot(JSON.parse(decoder.decode(await api.decrypt({name:mode,iv,additionalData:aad,tagLength:128},key,cipher))));
  } catch {throw new Error('Could not open this update. Check that the file and unlock key came together.');}
}
