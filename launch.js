async function frameFlowLaunch(tabId, type='open-v6') {
 if (!Number.isInteger(tabId)) throw Error('Нет активной вкладки.');
 const tab=await chrome.tabs.get(tabId);
 if (tab.url && !/^https:\/\/www\.youtube\.com\//.test(tab.url)) throw Error('Откройте обычное видео на www.youtube.com.');
 const send=async()=>{const r=await chrome.tabs.sendMessage(tabId,{type});if(!r?.ok)throw Error(r?.error||'Скрипт не подтвердил запуск.');return r;};
 try{return await send();}catch(e){
  if(!/Receiving end does not exist|Could not establish connection|message port closed|message channel closed|No matching message handler/i.test(String(e.message)))throw e;
  await chrome.scripting.executeScript({target:{tabId},files:['capture.js']});
  return await send();
 }
}
