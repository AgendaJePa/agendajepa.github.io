/* AgendaJePa 0.3.0: instalação opcional via recursos nativos do navegador. */
(() => {
 'use strict';
 const byId=id=>document.getElementById(id);
 const buttons=[byId('install-login'),byId('install-account')];
 const dialog=byId('install-dialog');
 const standalone=window.matchMedia('(display-mode: standalone)');
 let deferred=null,installed=false,prompting=false;
 function inApp(){return standalone.matches||navigator.standalone===true}
 function refreshButtons(){
  for(const button of buttons){button.hidden=inApp()||installed;button.disabled=prompting}
 }
 function explain(){
  const isiOS=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const isAndroid=/Android/i.test(navigator.userAgent);
  const instructions=byId('install-instructions');
  const p=document.createElement('p'),ol=document.createElement('ol');
  p.textContent=isiOS?'No Safari do iPhone ou iPad:':isAndroid?'No Chrome do celular:':'No Chrome ou Edge:';
  const steps=isiOS
   ?['Abra https://agendajepa.github.io/ no Safari.','Toque em Compartilhar.','Escolha Adicionar à Tela de Início. Se aparecer “Abrir como App da Web”, mantenha essa opção ativada.','Confirme em Adicionar.']
   :isAndroid
    ?['Abra https://agendajepa.github.io/ no Chrome.','No menu ⋮, escolha Instalar app (ou Adicionar à tela inicial).','Confirme a instalação e procure AgendaJePa na tela inicial.']
    :['Abra o menu ⋮ do navegador ou o ícone de instalação na barra de endereço.','Escolha Instalar AgendaJePa, se disponível.','Confirme e abra o aplicativo pelo seu ícone.'];
  for(const step of steps){const li=document.createElement('li');li.textContent=step;ol.append(li)}
  const hint=document.createElement('p');
  hint.textContent='Se a opção de instalar não aparecer, recarregue a página, tente no Chrome (Android/desktop) ou Safari (iOS) e verifique se o aplicativo já está instalado.';
  instructions.replaceChildren(p,ol,hint);
  if(!dialog.open)dialog.showModal();
 }
 async function requestInstall(){
  if(inApp()||installed||prompting)return;
  if(!deferred){explain();return}
  const event=deferred;deferred=null;prompting=true;refreshButtons();
  try{
   // Deve ocorrer diretamente na ação do usuário, antes de qualquer await.
   await event.prompt();
   await event.userChoice;
  }catch(error){
   console.warn('Instalação nativa indisponível.',error);
   explain();
  }finally{prompting=false;refreshButtons()}
 }
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();deferred=event;refreshButtons();
 });
 window.addEventListener('appinstalled',()=>{
  installed=true;deferred=null;
  if(dialog.open)dialog.close();
  refreshButtons();
 });
 if(standalone.addEventListener)standalone.addEventListener('change',refreshButtons);
 else if(standalone.addListener)standalone.addListener(refreshButtons);
 for(const button of buttons)button.addEventListener('click',requestInstall);
 byId('install-close').addEventListener('click',()=>dialog.close());
 byId('install-ok').addEventListener('click',()=>dialog.close());
 refreshButtons();
 if('serviceWorker' in navigator&&window.isSecureContext){
  // Apenas a experiência offline; nenhum dado da agenda passa pelo cache.
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .catch(error=>console.warn('Não foi possível iniciar o modo instalável.',error));
 }
})();
