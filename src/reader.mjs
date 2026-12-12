import {$,add,renderSnapshot} from './dom.mjs';
import {mountRecords} from './record-ui.mjs';
import {FEEDBACK_LIMIT} from './records.mjs';
import {responseFor,sealResponse} from './response.mjs';
import {unseal,FILE_LIMIT} from './handoff.mjs';
let currentUpdate=null,rows=[],generation=0;
function clearKey(){
  $('client-response-key').value='';$('response-ready').hidden=true;
  $('client-response-status').textContent='';
}
function resetFeedback(){
  generation++;currentUpdate=null;rows=[];clearKey();
  $('feedback-records').replaceChildren();$('client-feedback').hidden=true;$('export-response').disabled=true;
}
function startFeedback(update){
  resetFeedback();currentUpdate=update;$('client-feedback').hidden=false;
  mountRecords($('feedback-records'),{
    getRows:()=>rows,setRows:next=>{rows=next;generation++;clearKey();$('export-response').disabled=!rows.length;},
    kinds:['feedback'],limit:FEEDBACK_LIMIT
  });
}
$('export-response').addEventListener('click',async()=>{
  if(!currentUpdate||!rows.length)return;
  const expected=++generation,button=$('export-response');button.disabled=true;clearKey();
  try{
    const result=await sealResponse(responseFor(currentUpdate,rows));
    if(expected!==generation||!currentUpdate)return;
    const url=URL.createObjectURL(new Blob([result.file],{type:'application/json'}));
    const link=add(document.body,'a');link.href=url;link.download='onboardkit-response.okit-response';link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('client-response-key').value=result.key;$('response-ready').hidden=false;$('client-response-key').focus();$('client-response-key').select();
  }catch(e){if(expected===generation)$('client-response-status').textContent=e.message;}
  finally{if(expected===generation)button.disabled=!rows.length;}
});
$('unlock-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const file=$('update-file').files[0], input=$('unlock'), alert=$('reader-error');
  alert.hidden=true;
  if(!file)return;
  $('open-update').disabled=true;
  try{
    if(file.size>FILE_LIMIT)throw new Error('The update file must be smaller than 64 KB.');
    const update=await unseal(await file.text(),input.value);
    renderSnapshot($('reader-content'),update);startFeedback(update);
    $('reader-content').querySelector('h3').tabIndex=-1;
    $('reader-form-area').hidden=true;$('reader-result').hidden=false;
    $('reader-content').querySelector('h3').focus();
    $('unlock-form').reset();
  }catch(error){alert.textContent=error.message;alert.hidden=false;}
  finally{$('open-update').disabled=false;}
});
$('clear-update').addEventListener('click',()=>{
  if(rows.length&&!window.confirm('Close this update and discard feedback drafts from this page?'))return;
  resetFeedback();
  $('reader-content').replaceChildren();$('reader-result').hidden=true;$('reader-form-area').hidden=false;$('update-file').focus();
});
$('print-update').addEventListener('click',()=>window.print());
window.addEventListener('pagehide',()=>{resetFeedback();$('unlock-form').reset();$('reader-content').replaceChildren();$('reader-result').hidden=true;$('reader-form-area').hidden=false;});
