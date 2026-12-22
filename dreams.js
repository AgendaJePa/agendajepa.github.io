import { mobileToolbar,filterItem,desktopOnly,mobileOnly } from './mobile-tools.js?v=0.2.5';
import { createRow,updateRow,deleteRow,userId } from './api.js';
import { format,key } from './dates.js';
import { el,button,panel,row,heading,empty,input,textarea,select,field,fields,form,check,visibility,visValue,badgeVisibility,modal } from './ui.js';
import { compressDreamPhoto,uploadDreamPhoto,downloadDreamPhoto,removeDreamPhoto } from './dream-photos.js?v=0.2.4';
import { isRealized,realizationPatch,dreamGroups } from './dream-state.js?v=0.2.4';
import { openDreamSlideshow } from './slideshow.js?v=0.2.4';

const areas=['Família','Casal','Saúde','Espiritual','Trabalho/Estudos','Lazer','Outras'];
let filter='all',generation=0,observer=null;
const urls=new Set();
export function cleanupDreamImages(){
 generation++;observer?.disconnect();observer=null;
 for(const url of urls)URL.revokeObjectURL(url);urls.clear();
}
function loadCover(target,dream){
 const run=generation;
 const load=async()=>{
  try{
   const blob=await downloadDreamPhoto(dream);
   if(run!==generation||!target.isConnected)return;
   const url=URL.createObjectURL(blob);urls.add(url);
   const img=el('img');img.alt='Foto de '+dream.title;img.src=url;img.onerror=()=>{if(target.isConnected)target.textContent='Foto indisponível'};
   target.replaceChildren(img);
  }catch{if(run===generation&&target.isConnected)target.textContent='Foto indisponível'}
 };
 if('IntersectionObserver'in window){
  if(!observer)observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer?.unobserve(e.target);e.target.loadCover()}},{rootMargin:'160px'});
  target.loadCover=load;observer.observe(target);
 }else queueMicrotask(load);
}
function previewDream(dream){
 if(!dream.dream_photo_at)return;
 const body=el('div','photo-preview-status','Carregando foto…');
 let closed=false,url=null;
 modal(dream.title,body,()=>{closed=true;if(url)URL.revokeObjectURL(url)});
 downloadDreamPhoto(dream).then(blob=>{
  if(closed||!body.isConnected)return;
  url=URL.createObjectURL(blob);const img=el('img','photo-preview');img.src=url;img.alt=dream.title;body.replaceChildren(img);
 }).catch(()=>{if(!closed)body.textContent='Não foi possível carregar a foto.'});
}
export function openDream(ctx,g=null){
 const title=input('text',g?.title,'Ex.: Conhecer a Suíça');title.required=true;title.maxLength=160;
 const cover=input('file');cover.accept='image/*';
 const remove=check('Remover a foto atual',false);
 const done=check('Realizado',!!g&&isRealized(g));
 const vis=visibility(g,userId);
 const category=select([...new Set([...areas,g?.category].filter(Boolean))].map(c=>[c,c]),g?.category||'Família');
 const desc=textarea(g?.description,'Detalhes do sonho');
 const start=input('date',g?.start_date||key()),due=input('date',g?.due_date||'');
 const details=el('details');details.append(el('summary','','Mais detalhes'),field('Área',category),fields(field('Início',start),field('Prazo',due)),field('Observações',desc));
 const fieldsList=[field('Qual é o sonho?',title),field(g?.dream_photo_at?'Trocar foto (opcional)':'Foto (opcional)',cover)];
 if(g?.dream_photo_at)fieldsList.push(remove.label);
 fieldsList.push(done.label,vis.label,details);
 form(g?'Editar sonho':'Novo sonho',fieldsList,async()=>{
  if(!title.value.trim())throw Error('Informe o sonho.');
  if(start.value&&due.value&&due.value<start.value)throw Error('Prazo inválido.');
  const file=cover.files?.[0];let blob=null;
  if(file)blob=await compressDreamPhoto(file); // Valida antes de salvar o registro.
  const values={title:title.value.trim(),description:desc.value.trim()||null,category:category.value,start_date:start.value||null,due_date:due.value||null,visibility:visValue(vis),...realizationPatch(g,done.input.checked)};
  let saved;
  if(g){await updateRow('goals',g,values);saved={...g,...values}}
  else saved=await createRow('goals',values);
  let photoError=null;
  try{
   if(blob)await uploadDreamPhoto(saved,blob);
   else if(g?.dream_photo_at&&remove.input.checked)await removeDreamPhoto(saved);
  }catch(error){photoError=error}
  await ctx.refresh();
  if(photoError)ctx.toast('Sonho salvo, mas a foto não foi atualizada: '+photoError.message,true);
  else ctx.toast('Sonho salvo.');
 });
}
function dreamCard(ctx,dream){
 const realized=isRealized(dream),card=el('article','dream-card'+(realized?' dream-realized':''));
 if(dream.dream_photo_at){
  const cover=button('Carregando…',()=>previewDream(dream),'dream-cover');
  cover.setAttribute('aria-label','Abrir foto de '+dream.title);card.append(cover);loadCover(cover,dream);
 }else{
  const cover=button('+ Adicionar foto',()=>openDream(ctx,dream),'dream-cover dream-placeholder');
  card.append(cover);
 }
 const body=el('div','dream-card-body');
 const top=el('div','dream-card-top');top.append(el('strong','dream-title',dream.title));
 const label=el('label','dream-check');const tick=input('checkbox');tick.checked=realized;
 tick.setAttribute('aria-label',(realized?'Desmarcar realização: ':'Marcar como realizado: ')+dream.title);
 label.append(tick,el('span','',realized?'Realizado':'Realizado?'));
 tick.onchange=()=>{
  const wanted=tick.checked;tick.disabled=true;
  ctx.run(async()=>{try{await updateRow('goals',dream,realizationPatch(dream,wanted));await ctx.refresh();ctx.toast(wanted?'Sonho realizado!':'Sonho voltou aos pendentes.')}
  catch(error){tick.checked=!wanted;throw error}finally{tick.disabled=false}});
 };
 top.append(label);body.append(top,el('small','muted',[dream.category,badgeVisibility(dream),dream.due_date?'Até '+format(dream.due_date,{day:'numeric',month:'short',year:'numeric'}):''].filter(Boolean).join(' · ')));
 if(dream.description)body.append(el('p','dream-description',dream.description));
 const actions=row();actions.append(button('Editar',()=>openDream(ctx,dream)),button('Excluir',()=>ctx.run(async()=>{
  if(!confirm('Excluir este sonho?'))return;
  // Exclui a foto antes da exclusão lógica do sonho, usando a autorização atual.
  if(dream.dream_photo_at){
   await removeDreamPhoto(dream,{mark:true});
   // O marcador alterou version; obtém a versão atual por uma nova consulta/render.
   await ctx.refresh();const latest=ctx.data.goals.find(x=>x.id===dream.id);
   if(!latest)throw Error('Sonho não disponível.');
   if(latest.dream_photo_at)throw Error('A foto mudou durante a exclusão. Atualize e tente novamente.');
   await deleteRow('goals',latest);
  }else await deleteRow('goals',dream);
  await ctx.refresh();ctx.toast('Sonho excluído.');
 }),'danger'));
 body.append(actions);card.append(body);return card;
}
function grid(ctx,items){
 const wrap=el('div','dream-grid');for(const d of items)wrap.append(dreamCard(ctx,d));return wrap;
}
export function renderDreams(ctx,root){
 const {pending,realized}=dreamGroups(ctx.data.goals,filter);
 const picker=select([['all','Todos os sonhos'],['shared','Do casal'],['private','Meus privados']],filter);
 picker.setAttribute('aria-label','Filtrar sonhos por visibilidade');picker.onchange=()=>{filter=picker.value;ctx.render()};
 const toolbar=el('div','toolbar dream-toolbar');const actions=row();
 actions.append(button('▶ Apresentar sonhos',()=>openDreamSlideshow(pending),'secondary'),button('+ Novo sonho',()=>openDream(ctx),'primary'));
 // Usa children para compatibilidade com navegadores e testes.
 actions.children[0].disabled=pending.length===0;
 toolbar.append(picker,actions);
 root.append(mobileToolbar({items:[filterItem('Visibilidade',picker)],apply:([v])=>{filter=v;ctx.render()},primaryLabel:'+ Novo sonho',primary:()=>openDream(ctx)}),desktopOnly(toolbar));
 const pendingActions=row();pendingActions.append(el('small','',String(pending.length)));
 if(pending.length)pendingActions.append(mobileOnly(button('▶ Apresentar',()=>openDreamSlideshow(pending),'secondary mobile-present')));
 const current=panel(heading('Sonhos a realizar',pendingActions));
 current.append(pending.length?grid(ctx,pending):empty('Nenhum sonho pendente.'));root.append(current);
 const completed=panel(heading('Sonhos realizados',el('small','',String(realized.length))));
 completed.append(realized.length?grid(ctx,realized):empty('Ainda não há sonhos realizados.'));root.append(completed);
}
