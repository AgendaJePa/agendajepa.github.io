import { downloadPhoto } from './api.js?v=0.4.0';
import { downloadDreamPhoto } from './dream-photos.js?v=0.4.0';
import { isRealized } from './dream-state.js?v=0.4.0';
import { key,format } from './dates.js?v=0.4.0';
import { $,el,button,field,select,input,modal,closeModal,row } from './ui.js?v=0.4.0';

const musicURL=new URL('./memorias-instrumental.mp3',import.meta.url).href;
const SLIDE_MS=4500;
const dateOf=m=>m.memory_date||m.created_at?.slice(0,10)||key();
const monthLabel=(year,month)=>format(year+'-'+String(month).padStart(2,'0')+'-01',{month:'long',year:'numeric'});

/* Recebe exclusivamente os registros já autorizados e visíveis na retrospectiva. */
export function openSlideshow(photos,year){
 const groups=new Map();
 for(const photo of photos){
  const date=dateOf(photo);
  if(Number(date.slice(0,4))!==Number(year))continue;
  const month=Number(date.slice(5,7));
  if(!groups.has(month))groups.set(month,[]);
  groups.get(month).push(photo);
 }
 if(!groups.size)return;
 const months=[...groups.keys()].sort((a,b)=>b-a);
 const picker=select(months.map(m=>[String(m),monthLabel(year,m)+' · '+groups.get(m).length+' foto(s)']),String(months[0]));
 const song=input('file');song.accept='audio/*,.mp3,.m4a,.wav,.ogg';
 const info=el('p','note','A apresentação passa as fotos automaticamente. A trilha instrumental já está incluída; se preferir, escolha uma música do seu dispositivo, sem enviá-la ao aplicativo.');
 const controls=el('div','actions');
 controls.append(button('Cancelar',closeModal),button('▶ Iniciar',()=>{
  const month=Number(picker.value);
  const records=groups.get(month)?.slice().sort((a,b)=>dateOf(a).localeCompare(dateOf(b))||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));
  if(records?.length)playSlideshow(records,monthLabel(year,month),song.files?.[0]||null);
 },'primary'));
 const body=el('div');body.append(field('Mês',picker),field('Outra música (opcional)',song),info,controls);
 modal('Apresentação de fotos',body);
}

export function openDreamSlideshow(dreams){
 const records=dreams.filter(d=>d.status!=='cancelled'&&!isRealized(d));
 if(!records.length)return;
 const song=input('file');song.accept='audio/*,.mp3,.m4a,.wav,.ogg';
 const controls=el('div','actions');
 controls.append(button('Cancelar',closeModal),button('▶ Iniciar',()=>playSlideshow(records,'Sonhos a realizar',song.files?.[0]||null,{dreams:true}),'primary'));
 const body=el('div');
 body.append(el('p','muted',records.length+' sonho(s) pendente(s)'),field('Outra música (opcional)',song),controls);
 modal('Apresentação dos sonhos',body);
}

function playSlideshow(records,title,file,{dreams=false}={}){
 const dialog=$('modal');
 const localSong=file?URL.createObjectURL(file):null;
 const sound=new Audio(localSong||musicURL);
 const LEVEL=.55,FADE_MS=3000;
 sound.loop=true;sound.preload='auto';sound.volume=LEVEL;
 let audioContext=null,gain=null,fadeTimer=null,fadeInterval=null,fading=false;
 // Web Audio permite controlar o volume inclusive em navegadores móveis que
 // não aplicam mudanças em HTMLMediaElement.volume. Ativa no clique Iniciar.
 try{
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(AudioCtor){
   audioContext=new AudioCtor();gain=audioContext.createGain();
   gain.gain.value=LEVEL;
   const source=audioContext.createMediaElementSource(sound);
   source.connect(gain);gain.connect(audioContext.destination);sound.volume=1;
  }
 }catch{
  if(audioContext)try{audioContext.close().catch(()=>{})}catch{}
  audioContext=null;gain=null;try{sound.volume=LEVEL}catch{}
 }
 let index=0,playing=true,musicEnabled=true,closed=false,finished=false,timer=null,revision=0,currentURL=null,loading=true;
 // Guarda no máximo uma imagem exibida e uma imagem em decodificação.
 const pendingURLs=new Set();
 const stage=el('div','slideshow-stage');
 const status=el('p','slideshow-status','Carregando foto…');
 const progress=el('div','slideshow-progress');progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Progresso da apresentação');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax',String(records.length));
 const fill=el('div');progress.append(fill);
 const count=el('span','slideshow-count'),date=el('span','slideshow-date'),soundStatus=el('span','slideshow-sound-status');soundStatus.setAttribute('aria-live','polite');
 const play=button('⏸ Pausar',togglePlay,'slideshow-control');
 const previous=button('‹ Anterior',()=>go(index-1),'slideshow-control');
 const next=button('Próxima ›',()=>go(index+1),'slideshow-control');
 const music=button('♫ Música ligada',toggleMusic,'slideshow-control');music.setAttribute('aria-pressed','true');
 const controls=el('div','slideshow-controls');controls.append(previous,play,next,music);
 const meta=el('div','slideshow-meta');meta.append(count,date);
 const caption=el('h2','dream-slide-caption');caption.hidden=!dreams;
 const body=el('div','slideshow-body');body.append(stage,caption,meta,progress,controls,soundStatus);
 stage.append(status);

 function stopTimer(){clearTimeout(timer);timer=null}
 function revoke(url){if(url){URL.revokeObjectURL(url);pendingURLs.delete(url)}}
 function pauseSound(){sound.pause()}
 function resetFade(){
  clearTimeout(fadeTimer);clearInterval(fadeInterval);fadeTimer=null;fadeInterval=null;fading=false;
  if(gain&&audioContext){
   try{gain.gain.cancelScheduledValues(audioContext.currentTime);gain.gain.setValueAtTime(LEVEL,audioContext.currentTime)}catch{}
  }else try{sound.volume=LEVEL}catch{}
 }
 function finishPresentation(){
  pauseSound();resetFade();finished=true;playing=false;updateControls();soundStatus.textContent='Fim da apresentação.';
 }
 function fadeAndFinish(){
  if(closed||fading)return;
  if(!musicEnabled||sound.paused){finishPresentation();return}
  fading=true;soundStatus.textContent='Finalizando apresentação…';
  if(gain&&audioContext?.state==='running'){
   try{gain.gain.cancelScheduledValues(audioContext.currentTime);gain.gain.setValueAtTime(gain.gain.value,audioContext.currentTime);gain.gain.linearRampToValueAtTime(0,audioContext.currentTime+FADE_MS/1000)}catch{}
  }else{
   const started=Date.now(),initial=sound.volume;
   fadeInterval=setInterval(()=>{try{sound.volume=Math.max(0,initial*(1-(Date.now()-started)/FADE_MS))}catch{}},40);
  }
  fadeTimer=setTimeout(()=>{if(!closed&&fading)finishPresentation()},FADE_MS);
 }
 function startSound(){
  if(closed||!playing||!musicEnabled)return;
  try{
   if(audioContext?.state==='suspended')audioContext.resume().catch(()=>{});
   Promise.resolve(sound.play()).then(()=>{
    if(!closed&&playing&&musicEnabled)soundStatus.textContent='';
    else pauseSound();
   }).catch(()=>{if(!closed&&playing&&musicEnabled){soundStatus.textContent='Toque em “Ativar música” para liberar o som.';music.textContent='♫ Ativar música';music.setAttribute('aria-pressed','false')}});
  }catch{soundStatus.textContent='Áudio indisponível.'}
 }
 function updateControls(){
  previous.disabled=index===0;
  next.disabled=index===records.length-1;
  play.textContent=finished?'↻ Rever':playing?'⏸ Pausar':'▶ Continuar';
  count.textContent=(index+1)+' / '+records.length;
  date.textContent=dreams?[records[index].category,records[index].due_date?'Até '+format(records[index].due_date,{day:'numeric',month:'long',year:'numeric'}):''].filter(Boolean).join(' · '):format(dateOf(records[index]),{day:'numeric',month:'long',year:'numeric'});
  if(dreams)caption.textContent=records[index].title;
  fill.style.width=((index+1)/records.length*100)+'%';progress.setAttribute('aria-valuenow',String(index+1));
 }
 function schedule(){
  stopTimer();
  if(playing&&!closed&&!loading){
   timer=setTimeout(()=>{
    if(index<records.length-1)go(index+1);
    else fadeAndFinish()
   },SLIDE_MS);
  }
 }
 function togglePlay(){
  if(closed)return;
  if(finished){resetFade();finished=false;playing=true;try{sound.currentTime=0}catch{}startSound();go(0);return}
  playing=!playing;
  if(playing){startSound();schedule()}else{stopTimer();resetFade();pauseSound()}
  updateControls();
 }
 function toggleMusic(){
  if(closed)return;
  // Se o navegador bloqueou o som, este clique tenta liberá-lo.
  if(musicEnabled&&music.getAttribute('aria-pressed')==='false'){
   music.setAttribute('aria-pressed','true');music.textContent='♫ Música ligada';if(playing)startSound();return;
  }
  musicEnabled=!musicEnabled;
  music.setAttribute('aria-pressed',String(musicEnabled));
  music.textContent=musicEnabled?'♫ Música ligada':'♫ Sem música';
  soundStatus.textContent='';
  if(musicEnabled)startSound();else{pauseSound();if(fading)finishPresentation()}
 }
 async function go(target){
  if(closed||target<0||target>=records.length)return;
  stopTimer();resetFade();finished=false;index=target;loading=true;updateControls();
  const run=++revision;
  // Remove a foto anterior antes de buscar a próxima, inclusive em falhas.
  stage.replaceChildren(el('p','slideshow-status','Carregando foto…'));
  revoke(currentURL);currentURL=null;
  for(const url of [...pendingURLs])revoke(url);
  let url=null;
  try{
   const record=records[target];
   if(dreams&&!record.dream_photo_at){
    stage.replaceChildren(el('div','dream-slide-no-photo',record.title));caption.hidden=true;
    return;
   }
   caption.hidden=!dreams;
   const blob=await (dreams?downloadDreamPhoto(record):downloadPhoto(record));
   if(closed||run!==revision)return;
   url=URL.createObjectURL(blob);pendingURLs.add(url);
   const img=el('img','slideshow-photo');img.alt=dreams?record.title:'Memória de '+format(dateOf(record));img.src=url;
   if(typeof img.decode==='function')await img.decode();
   if(closed||run!==revision){if(pendingURLs.has(url))revoke(url);return}
   pendingURLs.delete(url);currentURL=url;url=null;
   stage.replaceChildren(img);
   if(!dreams&&record.observation)stage.append(el('p','slide-observation',record.observation));
  }catch{
   if(url&&pendingURLs.has(url))revoke(url);
   if(closed||run!==revision)return;
   stage.replaceChildren(el('p','slideshow-status',dreams?'Foto do sonho indisponível.':'Esta foto não pôde ser carregada.'));
  }finally{
   if(!closed&&run===revision){loading=false;schedule()}
  }
 }
 function onVisibility(){
  if(document.hidden&&playing&&!closed){playing=false;stopTimer();resetFade();pauseSound();updateControls()}
 }
 function onKey(e){
  if(closed||!dialog.open||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
  if(e.key==='ArrowLeft'){e.preventDefault();go(index-1)}
  if(e.key==='ArrowRight'){e.preventDefault();go(index+1)}
  if(e.key===' '&&e.target?.tagName!=='BUTTON'){e.preventDefault();togglePlay()}
 }
 function cleanup(){
  if(closed)return;closed=true;revision++;stopTimer();pauseSound();resetFade();
  if(audioContext)try{audioContext.close().catch(()=>{})}catch{}
  sound.removeAttribute('src');sound.load();
  if(localSong)revoke(localSong);
  revoke(currentURL);for(const url of [...pendingURLs])revoke(url);
  document.removeEventListener('visibilitychange',onVisibility);
  dialog.removeEventListener('keydown',onKey);
  dialog.classList.remove('slideshow-dialog');
 }
 sound.addEventListener('error',()=>{if(!closed){soundStatus.textContent='Não foi possível tocar esta música. As fotos continuam normalmente.';music.textContent='♫ Ativar música';music.setAttribute('aria-pressed','false')}});
 modal(title,body,cleanup);
 dialog.classList.add('slideshow-dialog');
 document.addEventListener('visibilitychange',onVisibility);
 dialog.addEventListener('keydown',onKey);
 // Chamado diretamente pelo clique Iniciar, antes de qualquer await: compatível com bloqueio de autoplay.
 startSound();go(0);
}
