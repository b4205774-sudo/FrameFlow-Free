importScripts('launch.js');
const valid=s=>typeof s==='string'&&/^[A-Za-z0-9 _.-]+$/.test(s)&&s!=='.'&&s!=='..'&&!s.endsWith('.');
async function handle(m,sender){
 if(m.type==='shortcut-state'){return {ok:true,commands:await chrome.commands.getAll()};}
 if(['open-download-settings','open-shortcut-settings'].includes(m.type)){
  const trusted=sender.tab?.url?.startsWith('https://www.youtube.com/')||sender.url===chrome.runtime.getURL('popup.html');
  if(!trusted)throw Error('Недопустимая вкладка');
  const ua=navigator.userAgent;let scheme='chrome';
  if(/Edg\//.test(ua))scheme='edge';else if(/OPR\//.test(ua))scheme='opera';else if(/Vivaldi\//.test(ua))scheme='vivaldi';else if(navigator.brave?.isBrave && await navigator.brave.isBrave().catch(()=>false))scheme='brave';
  const path=m.type==='open-shortcut-settings'?'extensions/shortcuts':'settings/downloads';
  try{await chrome.tabs.create({url:scheme+'://'+path});}catch(e){if(scheme==='chrome')throw e;await chrome.tabs.create({url:'chrome://'+path});}return {ok:true};}


 if(m.type==='seek-ended-zero'){
  // Fixed-purpose command: seek the same ended YouTube video to its first frame.
  const tab=sender.tab;
  if(!tab?.id||typeof m.id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(m.id))throw Error('Недопустимая вкладка');
  const url=new URL(tab.url||'https://invalid.invalid/');
  if(url.origin!=='https://www.youtube.com'||url.pathname!=='/watch'||url.searchParams.get('v')!==m.id)throw Error('Видео изменилось.');
  const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',args:[m.id],func:(id)=>{
   const url=new URL(location.href);
   if(url.origin!=='https://www.youtube.com'||url.pathname!=='/watch'||url.searchParams.get('v')!==id)return {requested:false};
   if(document.querySelector('#movie_player.ad-showing, #movie_player.ad-interrupting'))return {requested:false};
   const p=document.getElementById('movie_player'),v=document.querySelector('#movie_player video.html5-main-video');
   if(!p||!v||typeof p.seekTo!=='function')return {requested:false};
   const atEnd=v.ended||(Number.isFinite(v.duration)&&v.currentTime>=v.duration-.05);
   const zeroPending=Math.abs(v.currentTime)<.35&&v.readyState<2;
   if(!atEnd&&!zeroPending)return {requested:false};
   try{p.seekTo(0,true);return {requested:true};}catch{return {requested:false};}
  }});
  return {ok:true,...r?.result};
 }
 if(m.type==='quality'){
  if(!sender.tab?.id||!sender.tab.url?.startsWith('https://www.youtube.com/'))throw Error('Недопустимая вкладка');
  try{const [r]=await chrome.scripting.executeScript({target:{tabId:sender.tab.id},world:'MAIN',args:[m.quality],func:(quality)=>{
   const p=document.getElementById('movie_player');const heights={highres:4320,hd2880:2880,hd2160:2160,hd1440:1440,hd1080:1080,hd720:720,large:480,medium:360,small:240,tiny:144};
   const levels=(p?.getAvailableQualityLevels?.()||[]).filter(x=>heights[x]).sort((a,b)=>heights[b]-heights[a]);const cc=document.querySelector('.ytp-subtitles-button[aria-pressed="true"]');if(cc)cc.click();const level=quality==='max'?levels[0]:levels.find(x=>heights[x]<=1080)||levels[levels.length-1];if(!level)return {};
   let applied=false;try{if(typeof p.setPlaybackQualityRange==='function'){p.setPlaybackQualityRange(level,level);applied=true;}}catch{}try{if(typeof p.setPlaybackQuality==='function'){p.setPlaybackQuality(level);applied=true;}}catch{}return applied?{level,height:heights[level]}:{};
  }});return {ok:true,...r?.result};}catch{return {ok:true};}
 }
 if(m.type!=='write-frame')throw Error('Неизвестная команда');
 if(!sender.tab?.url?.startsWith('https://www.youtube.com/')||!valid(m.title)||!valid(m.run)||!/^\d{2,}-\d{2}-\d{2}\.jpg$/.test(m.file)||typeof m.data!=='string'||!m.data.startsWith('data:image/jpeg;base64,')||m.data.length>40000000)throw Error('Некорректные данные кадра');
 const id=await chrome.downloads.download({url:m.data,filename:`YouTube Frames/${m.title}/${m.run}/${m.file}`,saveAs:false,conflictAction:'uniquify'});
 const until=Date.now()+18000;
 while(Date.now()<until){const [item]=await chrome.downloads.search({id});if(item?.state==='complete')return {ok:true};if(item?.state==='interrupted')throw Error('Ошибка загрузки: '+item.error);await new Promise(r=>setTimeout(r,200))}
 await chrome.downloads.cancel(id).catch(()=>{});throw Error('Сохранение не завершено. Отключите запрос места сохранения в настройках загрузок браузера.');

}
chrome.runtime.onMessage.addListener((m,s,r)=>{if(!['open-download-settings','open-shortcut-settings','shortcut-state','write-frame','quality','seek-ended-zero'].includes(m.type))return;handle(m,s).then(r,e=>r({ok:false,error:e.message}));return true});
chrome.commands.onCommand.addListener(async c=>{if(c==='open-panel'){const [t]=await chrome.tabs.query({active:true,currentWindow:true});if(t?.id)await frameFlowLaunch(t.id).catch(e=>console.warn('FrameFlow:',e.message))}});
