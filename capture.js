(()=>{
if(globalThis.__frameFlowFree)return;
globalThis.__frameFlowFree=true;
const releaseVersion=chrome.runtime.getManifest().version;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const code=t=>[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join('-');
const videoId=()=>new URL(location.href).searchParams.get('v');
const ad=()=>!!document.querySelector('#movie_player.ad-showing, #movie_player.ad-interrupting');
let active=null,host=null,controls=null,lastRun=null,singleBusy=false;
function mount(){if(host){const target=document.fullscreenElement||document.body;if(host.parentNode!==target)target.append(host)}}
document.addEventListener('fullscreenchange',mount);
function latinTitle(){const raw=document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent||document.querySelector('meta[name="title"]')?.content||document.title.replace(/\s*-\s*YouTube\s*$/i,'');const map={а:'a',б:'b',в:'v',г:'g',ґ:'g',д:'d',е:'e',ё:'yo',є:'ye',ж:'zh',з:'z',и:'i',і:'i',ї:'yi',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};return raw.replace(/[А-Яа-яЁёІіЇїЄєҐґ]/g,c=>{const x=map[c.toLowerCase()]||'';return c===c.toUpperCase()?x.charAt(0).toUpperCase()+x.slice(1):x}).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[^A-Za-z0-9 ]/g,' ').replace(/\s+/g,' ').trim().replace(/^(.{24}\S*).*$/s,'$1').trim().slice(0,180)||('YT '+videoId().replace(/[^A-Za-z0-9_-]/g,'')).slice(0,24);}
function message(m){return Promise.race([chrome.runtime.sendMessage(m),sleep(30000).then(()=>{throw Error('Нет ответа от службы сохранения.')})]).then(r=>{if(!r?.ok)throw Error(r?.error||'Ошибка службы сохранения.');return r})}
function dataURL(blob){return new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(f.error);f.readAsDataURL(blob)})}
function panel(){
 if(host?.isConnected&&controls){host.style.display='block';mount();return;}
 if(host?.isConnected)host.remove();
 host=document.createElement('div');Object.assign(host.style,{position:'fixed',top:'80px',right:'12px',zIndex:'2147483647'});mount();
 const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>:host{all:initial}section{font:14px Arial;color:#202124;background:#fff;border:1px solid #bbb;border-radius:12px;width:340px;max-height:calc(100vh - 115px);overflow:auto;box-sizing:border-box;padding:16px;box-shadow:0 6px 30px #0005}h3{margin:0 0 12px}label{display:block;margin:9px 0}input,select{font:inherit;padding:5px;width:95px}select{width:100%}button{font:inherit;padding:8px 10px;border:0;border-radius:5px;cursor:pointer;background:#e52d3d;color:white;margin:4px 2px}button:disabled{opacity:.45;cursor:default}#stop,#skip,#close{background:#555}#preview{width:100%;max-height:180px;object-fit:contain;background:#eee}#status{overflow-wrap:anywhere;line-height:1.4;white-space:pre-line} [hidden]{display:none!important}#footerNav{display:flex;flex-wrap:nowrap;gap:4px;align-items:stretch}#footerNav button{font:600 11px Arial;line-height:1.2;white-space:nowrap;margin:0;padding:6px 5px;flex:1 1 auto;min-width:0}#footerNote{font:12px/1.4 Arial;margin-top:8px}#downloadSettings,#shortcutSettings{color:#c91f30;text-decoration:underline;cursor:pointer;font-weight:600}#settingsError{margin-top:4px;overflow-wrap:anywhere}.footerHint{color:#696565;margin-top:5px}#info{font:12px/1.4 Arial;margin-top:7px}</style><section><h3>FrameFlow Free · ${releaseVersion}<br><small>AXE DESIGN</small></h3><label>Интервал, сек. <select id="step"><option>10</option><option>20</option><option>30</option><option selected>60</option></select></label><label>Начало <select id="origin"><option value="current">С текущей позиции</option><option value="zero">С начала видео</option></select></label><label>Качество <select id="quality"><option value="fhd">Full HD — 1920 × 1080</option></select></label><div id="resolution"></div><label>Режим <select id="mode"><option value="auto">Автоматический</option><option value="manual">Ручной — сохранить / пропустить</option></select></label><label id="waitLabel" hidden>Ожидание решения, сек. <input id="wait" type="number" min="1" max="120" value="10"></label><div>Папка: Загрузки / YouTube Frames</div><button id="start">Начать</button><button id="stop" disabled>Стоп</button><button id="close">Закрыть</button><div id="status" role="status">Готово к запуску. JPG 95%.</div><div id="decision" hidden><img id="preview"><button id="save">Сохранить кадр</button><button id="skip">Пропустить</button><div id="countdown"></div></div><hr><nav id="footerNav" aria-label="Информация"><button id="help">Справка</button><button id="about">О программе</button><button id="privacy">Конфиденциальность</button></nav><div id="info" hidden></div><div id="footerNote">Отключите запрос места сохранения файлов.<br><a id="downloadSettings" href="chrome://settings/downloads">Открыть настройки загрузок ↗</a><div id="settingsError" role="status" hidden></div><br><a id="shortcutSettings" href="chrome://extensions/shortcuts">Настроить горячие клавиши ↗</a><div class="footerHint"><span id="shortcutHint">Проверяю назначение клавиш…</span><br>Используйте только разрешённый контент.</div></div></section>`;
 const $=id=>root.getElementById(id);const ui={};for(const id of ['step','origin','quality','mode','wait','waitLabel','start','stop','close','status','decision','preview','save','skip','countdown','resolution'])ui[id]=$(id);
 controls=ui;
 for(const [id,type,path] of [['downloadSettings','open-download-settings','settings/downloads'],['shortcutSettings','open-shortcut-settings','extensions/shortcuts']]) $(id).onclick=async e=>{e.preventDefault();const note=$('settingsError');note.hidden=true;try{await message({type});}catch{note.textContent='Откройте вручную в адресной строке: chrome://'+path;note.hidden=false;}};
 const refreshShortcuts=async()=>{try{const r=await message({type:'shortcut-state'});const names={'open-panel':'Открыть панель','capture-current':'Сохранить кадр'};$('shortcutHint').textContent=r.commands.filter(c=>names[c.name]).map(c=>names[c.name]+': '+(c.shortcut||'не назначено')).join(' · ');}catch{$('shortcutHint').textContent='Проверьте назначение горячих клавиш в браузере.';}};
 refreshShortcuts();window.addEventListener('focus',refreshShortcuts);
 for(const [key,txt] of Object.entries({help:"Отключите запрос места сохранения в настройках загрузок браузера. Горячие клавиши можно изменить по ссылке под панелью. Используйте только разрешённый контент.",privacy:"Кадры обрабатываются локально и записываются через загрузки браузера. Расширение не отправляет изображения или историю просмотров на серверы разработчика. Разрешения: доступ к YouTube, управление качеством, сохранение файлов и локальные настройки.",about:`FrameFlow Free ${releaseVersion} — AXE DESIGN. Бесплатная русскоязычная версия. Захват кадров YouTube с заданным интервалом. Официальный сайт: https://frameflow.axedesign.site/`})) $(key).onclick=()=>{const e=$("info");e.hidden=!e.hidden&&e.textContent===txt;e.textContent=txt}; ui.mode.onchange=()=>ui.waitLabel.hidden=ui.mode.value!=='manual';
 ui.start.onclick=()=>start(ui);ui.stop.onclick=()=>{if(active){active.cancel=true;active.resolve?.(false);ui.status.textContent='Остановка…'}};ui.close.onclick=()=>{if(active){active.cancel=true;active.resolve?.(false)}host.style.display='none'};
}
function check(s){if(s.cancel)throw Error('Остановлено пользователем.');if(videoId()!==s.id||!s.video.isConnected)throw Error('Видео изменилось.');if(ad())throw Error('Началась реклама. Повторите после её окончания.');if(performance.now()>s.deadline)throw Error('Достигнут предел времени сеанса.');}
async function seek(s,t){
 const v=s.video;check(s);
 // YouTube's end screen can keep the media element at the final timestamp after a direct seek.
 const endedZero=t===0&&(v.ended||(Number.isFinite(v.duration)&&v.currentTime>=v.duration-.05));
 v.pause();v.currentTime=t;const started=performance.now(),until=started+20000;let recovered=false;
 while(performance.now()<until){
  check(s);
  if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<.35){await sleep(200);check(s);if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<.35)return;}
  // Retry only the failed zero seek of an originally ended video, at most once.
  if(endedZero&&!recovered&&performance.now()>=started+2000){
   recovered=true;check(s);
   try{await message({type:'seek-ended-zero',id:s.id});}catch{}
   check(s);v.pause();
  }
  await sleep(100);
 }
 throw Error('Не удалось загрузить кадр '+code(t)+(endedZero?'. Нажмите «Повторить», остановите видео и запустите захват снова.':''));
}
function decide(s,ui,blob,seconds){return new Promise(resolve=>{const url=URL.createObjectURL(blob);ui.preview.src=url;ui.decision.hidden=false;let left=seconds,done=false,timer;const finish=value=>{if(done)return;done=true;clearInterval(timer);ui.decision.hidden=true;ui.preview.removeAttribute('src');URL.revokeObjectURL(url);ui.save.onclick=ui.skip.onclick=null;s.resolve=null;resolve(value)};s.resolve=finish;ui.save.onclick=()=>finish(true);ui.skip.onclick=()=>finish(false);ui.countdown.textContent=`Автопропуск через ${left} сек.`;timer=setInterval(()=>{left--;ui.countdown.textContent=`Автопропуск через ${left} сек.`;if(left<=0||s.cancel||videoId()!==s.id)finish(false)},1000);});}
async function start(ui){
 if(active||singleBusy)return;const step=Number(ui.step.value),wait=Number(ui.wait.value),mode=ui.mode.value;const v=document.querySelector('#movie_player video.html5-main-video'),id=videoId();
 if(!Number.isInteger(step)||![10,20,30,60].includes(step)||!Number.isInteger(wait)||wait<1||wait>120){ui.status.textContent='Проверьте числовые настройки.';return}
 if(!v||!id||!Number.isFinite(v.duration)||v.duration<=0||ad()){ui.status.textContent='Дождитесь загрузки обычного видео и окончания рекламы.';return}
 const duration=v.duration, first=ui.origin.value==='zero'?0:Math.floor(v.currentTime),total=Math.max(0,Math.ceil((duration-first)/step));
 const s=active={video:v,id,cancel:false,deadline:performance.now()+Math.min(24*3600,60+total*(60+(mode==='manual'?wait:0)))*1000};let saved=0,skipped=0,processed=0;
 for(const k of ['step','origin','quality','mode','wait','start'])ui[k].disabled=true;ui.stop.disabled=false;
 try{
 const title=latinTitle(),name=`${step}s_${new Date().toISOString().replace(/[:.]/g,'-')}`;

 lastRun={id,title,name}; check(s);v.pause();
 if(total>0){ui.status.textContent='Запрашиваю качество видео…';const q=await message({type:'quality',quality:ui.quality.value});s.expected=ui.quality.value==='fhd'?Math.min(1080,q.height||1080):q.height||0;ui.resolution.textContent=q.level?'Запрошено: '+q.level:'YouTube не предоставил управление качеством.';}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 for(let i=0;i<total;i++){
  check(s);const t=first+i*step;if(t>=duration||t>=v.duration)break;
  ui.status.textContent=`Кадр ${i+1}/${total} · ${code(t)}\nСохранено: ${saved}; пропущено: ${skipped}`;
  await seek(s,t);check(s);
  if(s.expected && v.videoHeight<s.expected && (i===0||i%10===0)){const end=performance.now()+15000;while(v.videoHeight<s.expected && performance.now()<end){check(s);await sleep(250);} }
  const scale=ui.quality.value==='fhd'?Math.min(1,1920/v.videoWidth,1080/v.videoHeight):1;canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale);if(!canvas.width||!canvas.height)throw Error('Нет изображения.');ui.resolution.textContent=`Источник: ${v.videoWidth} × ${v.videoHeight}; JPG: ${canvas.width} × ${canvas.height}`+(ui.quality.value==='fhd'&&canvas.height<1080?' (ниже Full HD)':'');ctx.drawImage(v,0,0,canvas.width,canvas.height);
  const blob=await new Promise((res,rej)=>{const timeout=setTimeout(()=>rej(Error('Тайм-аут кодирования JPG.')),10000);canvas.toBlob(b=>{clearTimeout(timeout);b?res(b):rej(Error('Не удалось создать JPG.'))},'image/jpeg',.95)});check(s);
  const keep=mode==='auto'||await decide(s,ui,blob,wait);check(s);
  if(keep){await message({type:'write-frame',title,run:name,file:code(t)+'.jpg',data:await dataURL(blob)});saved++;}else skipped++;
  processed++;await sleep(100);
 }
 ui.status.textContent=`Завершено. Обработано: ${processed}/${total}. Сохранено: ${saved}; пропущено: ${skipped}.${saved?`\nПапка: ${title} / ${name}`:'\nФайлы не сохранены; папка прохода не создана.'}\nМожно изменить интервал и запустить снова.`;
 }catch(e){ui.status.textContent=`${e.name==='AbortError'?'Выбор папки отменён.':e.message}\nСохранено: ${saved}; пропущено: ${skipped}.`}
 finally{if(videoId()===id&&v.isConnected)v.pause();active=null;ui.decision.hidden=true;for(const k of ['step','origin','quality','mode','wait','start'])ui[k].disabled=false;ui.stop.disabled=true;}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(msg.type==='open-v6'){try{panel();reply({ok:true})}catch(e){reply({ok:false,error:e.message})}}});
})();
