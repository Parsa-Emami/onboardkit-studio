import {$,renderSnapshot} from './dom.mjs';
import {unseal,FILE_LIMIT} from './handoff.mjs';
$('unlock-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const file=$('update-file').files[0], input=$('unlock'), alert=$('reader-error');
  alert.hidden=true;
  if(!file)return;
  $('open-update').disabled=true;
  try{
    if(file.size>FILE_LIMIT)throw new Error('The update file must be smaller than 64 KB.');
    const update=await unseal(await file.text(),input.value);
    renderSnapshot($('reader-content'),update);
    $('reader-content').querySelector('h3').tabIndex=-1;
    $('reader-form-area').hidden=true;$('reader-result').hidden=false;
    $('reader-content').querySelector('h3').focus();
    $('unlock-form').reset();
  }catch(error){alert.textContent=error.message;alert.hidden=false;}
  finally{$('open-update').disabled=false;}
});
$('clear-update').addEventListener('click',()=>{
  $('reader-content').replaceChildren();$('reader-result').hidden=true;$('reader-form-area').hidden=false;$('update-file').focus();
});
$('print-update').addEventListener('click',()=>window.print());
window.addEventListener('pagehide',()=>{$('unlock-form').reset();$('reader-content').replaceChildren();$('reader-result').hidden=true;$('reader-form-area').hidden=false;});
