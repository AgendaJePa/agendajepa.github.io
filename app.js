import { authContext,signIn,signOut,loadAll,readVerse,db } from './api.js';
import { key,format } from './dates.js';
import { $,el,button,closeModal } from './ui.js';
import { renderCalendar,openEvent } from './calendar.js?v=0.2.5';
import { renderPhotos,cleanupPhotos } from './photos.js?v=0.2.5';
import { renderRetrospective } from './retrospective.js?v=0.2.5';
import { renderDreams,cleanupDreamImages } from './dreams.js?v=0.2.5';
import { renderFaith,renderBirthdays,renderCategories } from './extras.js?v=0.2.5';

const pages={calendar:renderCalendar,photos:renderPhotos,retrospective:renderRetrospective,goals:renderDreams,faith:renderFaith,birthdays:renderBirthdays,categories:renderCategories};
let current='calendar',busy=false,inflight=null,timer,toastTimer,activeUser=null;
const accountToggle=$('account-toggle'),moreToggle=$('more-toggle'),accountMenu=$('account-menu'),moreMenu=$('more-menu');
function toggleMenu(toggle,menu,open){menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
function closeMenus(){toggleMenu(accountToggle,accountMenu,false);toggleMenu(moreToggle,moreMenu,false)}
function switchMenu(toggle,menu){const shouldOpen=menu.hidden;closeMenus();toggleMenu(toggle,menu,shouldOpen)}
function syncText(t){$('sync-status').textContent=t;$('mobile-sync-status').textContent=t}
function syncBusy(value){$('refresh').disabled=value;$('mobile-refresh').disabled=value}
function updateDate(){
 const today=key();$('date-today').textContent=format(today,{weekday:'long',day:'numeric',month:'long'});
 $('mobile-date').dateTime=today;$('mobile-date').textContent=format(today,{weekday:'short',day:'numeric',month:'short'});
}
const ctx={
 data:null,verse:null,
 toast(message,error=false){
  const box=$('toast');box.textContent=message;box.classList.toggle('error',error);box.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,5500);
 },
 async run(fn){try{await fn()}catch(err){ctx.toast(err.message||String(err),true)}},
 navigate(page){
  if(!pages[page])return;closeMenus();current=page;ctx.render();
  window.scrollTo({top:0,behavior:'instant'});
 },
 render(){
  if(!ctx.data)return;
  cleanupPhotos();cleanupDreamImages();
  document.querySelectorAll('#navigation [data-page],#more-menu [data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===current);b.setAttribute('aria-current',b.dataset.page===current?'page':'false')});
  moreToggle.classList.toggle('active',['birthdays','categories'].includes(current));
  moreToggle.setAttribute('aria-current',['birthdays','categories'].includes(current)?'page':'false');
  $('quick-add').hidden=current!=='calendar';updateDate();
  const root=$('content');root.replaceChildren();pages[current](ctx,root);
 },
 async refresh(silent=false){
  if(busy){
   if(silent)return;
   await inflight;
   return ctx.refresh(false);
  }
  busy=true;syncBusy(true);syncText('Sincronizando…');
  inflight=(async()=>{
   try{
    ctx.data=await loadAll();
    try{ctx.verse=await readVerse(key())}catch{ctx.verse=null}
    syncText('Atualizado '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));
    ctx.render();
   }catch(error){
    syncText('Não foi possível atualizar');
    if(!ctx.data){$('content').replaceChildren(el('p','message',error.message),button('Tentar novamente',()=>ctx.refresh(),'primary'))}
    if(!silent)ctx.toast('Falha ao atualizar: '+error.message,true);
   }finally{busy=false;syncBusy(false)}
  })();
  return inflight;
 }
};
$('sign-in').onclick=()=>ctx.run(signIn);
$('sign-out-blocked').onclick=()=>ctx.run(signOut);
$('logout').onclick=()=>ctx.run(signOut);
document.querySelectorAll('#navigation [data-page],#more-menu [data-page]').forEach(b=>b.onclick=()=>ctx.navigate(b.dataset.page));
accountToggle.onclick=()=>switchMenu(accountToggle,accountMenu);
moreToggle.onclick=()=>switchMenu(moreToggle,moreMenu);
$('mobile-refresh').onclick=()=>ctx.run(()=>ctx.refresh());
$('mobile-logout').onclick=()=>{closeMenus();ctx.run(signOut)};
document.addEventListener('click',e=>{
 if(!accountMenu.hidden&&!accountMenu.contains(e.target)&&!accountToggle.contains(e.target))toggleMenu(accountToggle,accountMenu,false);
 if(!moreMenu.hidden&&!moreMenu.contains(e.target)&&!moreToggle.contains(e.target))toggleMenu(moreToggle,moreMenu,false);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!accountMenu.hidden){toggleMenu(accountToggle,accountMenu,false);accountToggle.focus()}if(!moreMenu.hidden){toggleMenu(moreToggle,moreMenu,false);moreToggle.focus()}}});
$('refresh').onclick=()=>ctx.run(()=>ctx.refresh());
$('quick-add').onclick=()=>{if(ctx.data)openEvent(ctx)};
window.addEventListener('online',()=>{if(ctx.data)ctx.refresh(true)});
window.addEventListener('offline',()=>{syncText('Sem conexão — alterações indisponíveis')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeUser&&!$('modal').open)ctx.refresh(true)});
db.auth.onAuthStateChange((event,session)=>{
 if(activeUser&&(event==='SIGNED_OUT'||session?.user?.id&&session.user.id!==activeUser)){
  cleanupPhotos();cleanupDreamImages();ctx.data=null;location.reload();
 }
});
async function init(){
 try{
  const result=await authContext();
  if(!result){$('login-status').textContent='Entre com sua conta Google.';$('sign-in').hidden=false;return}
  if(result.blocked){$('login-status').textContent='Sua conta aguarda autorização.';$('sign-out-blocked').hidden=false;return}
  activeUser=result.user.id;
  $('greeting').textContent='Olá, '+result.name+'!';$('mobile-greeting').textContent='Olá, '+result.name+'!';
  $('family-name').textContent=result.family;
  updateDate();
  $('login').hidden=true;$('app').hidden=false;
  await ctx.refresh();
  timer=setInterval(()=>{if(!document.hidden&&!$('modal').open)ctx.refresh(true)},45000);
 }catch(error){
  if(!$('app').hidden){ctx.toast(error.message,true)}
  else{$('login-status').textContent=error.message;$('sign-out-blocked').hidden=false}
 }
}
init();
