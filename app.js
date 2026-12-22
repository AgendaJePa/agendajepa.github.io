import { authContext,signIn,signOut,loadAll,readVerse,db } from './api.js';
import { key,format } from './dates.js';
import { $,el,button,closeModal } from './ui.js';
import { renderCalendar,openEvent } from './calendar.js?v=0.2.4';
import { renderPhotos,cleanupPhotos } from './photos.js';
import { renderRetrospective } from './retrospective.js?v=0.2.4';
import { renderDreams,cleanupDreamImages } from './dreams.js?v=0.2.4';
import { renderFaith,renderBirthdays,renderCategories } from './extras.js';

const pages={calendar:renderCalendar,photos:renderPhotos,retrospective:renderRetrospective,goals:renderDreams,faith:renderFaith,birthdays:renderBirthdays,categories:renderCategories};
let current='calendar',busy=false,inflight=null,timer,toastTimer,activeUser=null;
const ctx={
 data:null,verse:null,
 toast(message,error=false){
  const box=$('toast');box.textContent=message;box.classList.toggle('error',error);box.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,5500);
 },
 async run(fn){try{await fn()}catch(err){ctx.toast(err.message||String(err),true)}},
 navigate(page){
  if(!pages[page])return;current=page;ctx.render();
  window.scrollTo({top:0,behavior:'instant'});
 },
 render(){
  if(!ctx.data)return;
  cleanupPhotos();cleanupDreamImages();
  $('navigation').querySelectorAll('button').forEach(b=>{b.classList.toggle('active',b.dataset.page===current);b.setAttribute('aria-current',b.dataset.page===current?'page':'false')});
  const root=$('content');root.replaceChildren();pages[current](ctx,root);
 },
 async refresh(silent=false){
  if(busy){
   if(silent)return;
   await inflight;
   return ctx.refresh(false);
  }
  busy=true;$('refresh').disabled=true;$('sync-status').textContent='Sincronizando…';
  inflight=(async()=>{
   try{
    ctx.data=await loadAll();
    try{ctx.verse=await readVerse(key())}catch{ctx.verse=null}
    $('sync-status').textContent='Atualizado '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    ctx.render();
   }catch(error){
    $('sync-status').textContent='Não foi possível atualizar';
    if(!ctx.data){$('content').replaceChildren(el('p','message',error.message),button('Tentar novamente',()=>ctx.refresh(),'primary'))}
    if(!silent)ctx.toast('Falha ao atualizar: '+error.message,true);
   }finally{busy=false;$('refresh').disabled=false}
  })();
  return inflight;
 }
};
$('sign-in').onclick=()=>ctx.run(signIn);
$('sign-out-blocked').onclick=()=>ctx.run(signOut);
$('logout').onclick=()=>ctx.run(signOut);
$('navigation').querySelectorAll('button').forEach(b=>b.onclick=()=>ctx.navigate(b.dataset.page));
$('refresh').onclick=()=>ctx.run(()=>ctx.refresh());
$('quick-add').onclick=()=>{if(ctx.data)openEvent(ctx)};
window.addEventListener('online',()=>{if(ctx.data)ctx.refresh(true)});
window.addEventListener('offline',()=>{$('sync-status').textContent='Sem conexão — alterações indisponíveis'});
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
  $('greeting').textContent='Olá, '+result.name+'!';
  $('family-name').textContent=result.family;
  $('date-today').textContent=format(key(),{weekday:'long',day:'numeric',month:'long'});
  // Botão Sair também na interface mobile.
  const logout=button('Sair',()=>ctx.run(signOut),'secondary mobile-logout');
  $('refresh').after(logout);
  $('login').hidden=true;$('app').hidden=false;
  await ctx.refresh();
  timer=setInterval(()=>{if(!document.hidden&&!$('modal').open)ctx.refresh(true)},45000);
 }catch(error){
  if(!$('app').hidden){ctx.toast(error.message,true)}
  else{$('login-status').textContent=error.message;$('sign-out-blocked').hidden=false}
 }
}
init();
