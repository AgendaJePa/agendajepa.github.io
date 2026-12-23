import { mobileToolbar,filterItem } from './mobile-tools.js?v=0.4.0';
import { addPhoto,removePhoto,downloadPhoto,updateRow,userId } from './api.js?v=0.4.0';
import { key,format,monthNames } from './dates.js?v=0.4.0';
import { el,button,panel,heading,row,empty,field,input,select,form,check,visValue,visibility,modal,closeModal,badgeVisibility,textarea } from './ui.js?v=0.4.0';

let filterYear=Number(key().slice(0,4)), filterMonth='all', filterPrivacy='all';
const urls=new Set();
let observer=null;
let generation=0;
export function cleanupPhotos(){
 generation++;
 observer?.disconnect();observer=null;
 for(const url of urls)URL.revokeObjectURL(url);
 urls.clear();
}

export const galleryPhotos=data=>data.memories.filter(m=>m.in_gallery!==false);
export const eventPhotos=(data,id)=>data.memories.filter(m=>m.event_id===id);
function eventSelect(ctx,value=''){return select([['','Sem evento'],...ctx.data.events.map(e=>[e.id,e.title+' · '+format(e.start_date)])],value)}
function photoVisibility(ctx,m){return badgeVisibility(ctx.data.events.some(e=>e.id===m.event_id&&e.visibility==='private')?{...m,visibility:'private'}:m)}
function photoDate(m){return m.memory_date||m.created_at?.slice(0,10)||key()}

function observePhoto(button,m){
 const load=async()=>{
  const run=generation;
  try{
   const blob=await downloadPhoto(m);
   if(run!==generation||!button.isConnected)return;
   const url=URL.createObjectURL(blob);urls.add(url);
   const img=el('img');img.alt='Foto de '+format(photoDate(m));img.src=url;
   button.replaceChildren(img);
  }catch(err){
   if(run===generation&&button.isConnected)button.textContent='Foto indisponível';
  }
 };
 if('IntersectionObserver'in window){
  if(!observer)observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    observer?.unobserve(entry.target);entry.target.loadPhoto();
   }
  },{rootMargin:'180px'});
  button.loadPhoto=load;observer.observe(button);
 }else queueMicrotask(load);
}

function openPhoto(ctx,m){
 const box=el('div');const placeholder=el('p','photo-preview-status','Carregando foto...');
 box.append(placeholder,el('p','muted',format(photoDate(m),{day:'numeric',month:'long',year:'numeric'})+' · '+photoVisibility(ctx,m)));
 if(m.observation)box.append(el('p','photo-observation',m.observation));
 const linked=ctx.data.events.find(e=>e.id===m.event_id);if(linked)box.append(el('p','note','Evento: '+linked.title));
 let objectURL=null,closed=false;
 modal('Memória',box,()=>{closed=true;if(objectURL)URL.revokeObjectURL(objectURL)});
 downloadPhoto(m).then(blob=>{
  if(closed||!box.isConnected)return;
  objectURL=URL.createObjectURL(blob);
  const img=el('img','photo-preview');img.alt='Foto da memória';img.src=objectURL;
  placeholder.replaceWith(img);
 }).catch(error=>{if(!closed)placeholder.textContent=error.message;});
}

export function photoGrid(ctx,records,{editable=true,modalGrid=false}={}){
 const grid=el('div','photo-grid');
 for(const m of records){
  const card=el('article','photo-card');
  const picture=button('Carregando…',()=>openPhoto(ctx,m),'photo-image');
  picture.setAttribute('aria-label','Abrir foto de '+format(photoDate(m)));
  const caption=el('div','photo-caption');
  caption.append(el('strong','',format(photoDate(m))),el('small','',photoVisibility(ctx,m)));
  if(m.observation)caption.append(el('p','photo-observation',m.observation));
  const linked=ctx.data.events.find(e=>e.id===m.event_id);if(linked)caption.append(el('small','','Evento: '+linked.title));
  if(editable){
   const actions=row();
   actions.append(button('Editar',()=>editPhoto(ctx,m)));
   actions.append(button('Excluir',()=>deletePhoto(ctx,m),'danger'));
   caption.append(actions);
  }
  card.append(picture,caption);
  grid.append(card);observePhoto(picture,m);
 }
 return grid;
}

export function renderPhotos(ctx,root){
 const all=galleryPhotos(ctx.data).slice().sort((a,b)=>photoDate(b).localeCompare(photoDate(a))||b.created_at.localeCompare(a.created_at));
 const years=new Set([Number(key().slice(0,4)),filterYear,...all.map(m=>Number(photoDate(m).slice(0,4)))]);
 const year=select([...years].sort((a,b)=>b-a).map(y=>[String(y),String(y)]),String(filterYear));
 const month=select([['all','Todos os meses'],...monthNames.map((m,i)=>[String(i+1),m])],filterMonth);
 const privacy=select([['all','Todas as fotos'],['shared','Compartilhadas'],['private','Minhas privadas']],filterPrivacy);
 year.setAttribute('aria-label','Ano');month.setAttribute('aria-label','Mês');privacy.setAttribute('aria-label','Privacidade');
 year.onchange=()=>{filterYear=Number(year.value);ctx.render()};month.onchange=()=>{filterMonth=month.value;ctx.render()};privacy.onchange=()=>{filterPrivacy=privacy.value;ctx.render()};
 const selected=all.filter(m=>{
  const d=photoDate(m);
  return Number(d.slice(0,4))===filterYear&&(filterMonth==='all'||Number(d.slice(5,7))===Number(filterMonth))&&(filterPrivacy==='all'||m.visibility===filterPrivacy);
 });
 const bytes=all.reduce((sum,m)=>sum+Number(m.file_size||0),0);
 const hero=el('div','hero');const intro=el('div');
 intro.append(el('h2','','Memórias'),el('p','','Cada foto guarda um pedacinho da nossa história.'),el('small','',all.length+' fotos visíveis · '+(bytes/1024/1024).toFixed(1)+' MB'));
 hero.append(intro,el('span','floral','✿'));root.append(hero);
 root.append(mobileToolbar({title:'Fotos',items:[filterItem('Ano',year,String(key().slice(0,4))),filterItem('Mês',month),filterItem('Visibilidade',privacy)],apply:([y,m,v])=>{filterYear=Number(y);filterMonth=m;filterPrivacy=v;ctx.render()},primaryLabel:'+ Nova foto',primary:()=>openUpload(ctx)}));
 if(!selected.length)root.append(panel(empty('Nenhuma foto neste período. Adicione uma memória.')));
 else if(filterMonth==='all'){
  const grouped=new Map();
  for(const m of selected){const k=photoDate(m).slice(0,7);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(m)}
  for(const [k,items]of grouped)root.append(panel(heading(format(k+'-01',{month:'long',year:'numeric'}),el('small','',items.length+' fotos')),photoGrid(ctx,items)));
 }else root.append(panel(heading(selected.length+' fotos'),photoGrid(ctx,selected)));
 const archived=ctx.data.memories.filter(m=>m.in_gallery===false&&m.event_id&&!ctx.data.events.some(e=>e.id===m.event_id));
 if(archived.length)root.append(panel(heading('Anexos arquivados',button('Ver anexos ('+archived.length+')',()=>{const box=el('div');box.append(el('p','note','Fotos exclusivas de eventos excluídos. Edite uma foto para movê-la para a galeria ou vinculá-la a outro evento.'),photoGrid(ctx,archived));modal('Anexos arquivados',box)})),el('p','note','Não entram na galeria nem nas apresentações.')));
 root.append(el('p','note','As fotos são comprimidas antes do envio e armazenadas em um bucket privado. Fotos já baixadas por alguém não podem ser revogadas retroativamente.'));
}

export function openEventPhotos(ctx,event,date=event.start_date){
 const box=el('div');const records=eventPhotos(ctx.data,event.id);
 box.append(el('p','note','Fotos vinculadas a '+event.title+'.'),button('+ Adicionar fotos',()=>openUpload(ctx,event,date),'primary'));
 if(records.length)box.append(photoGrid(ctx,records));
 else box.append(empty('Nenhuma foto neste evento.'));
 modal('Fotos do evento',box);
}
export function openUpload(ctx,event=null,eventDate=null){
 const files=input('file');files.accept='image/*';files.multiple=true;files.required=true;
 const date=input('date',eventDate||key());date.required=true;
 const link=eventSelect(ctx,event?.id||'');link.disabled=!!event;
 const vis=check('Somente eu posso visualizar',event?.visibility==='private');
 const gallery=check('Incluir também na área de Fotos',!event);
 const notes=el('div');
 let observations=[];
 files.addEventListener('change',()=>{notes.replaceChildren();observations=[...files.files].slice(0,20).map((file,i)=>{
  const note=textarea('','Observação opcional');note.maxLength=2000;notes.append(field('Observação da foto '+(i+1)+' — '+file.name,note));return note;
 })});
 function sync(){
  const linked=ctx.data.events.find(e=>e.id===link.value);
  if(linked?.visibility==='private'){vis.input.checked=true;vis.input.disabled=true}else vis.input.disabled=false;
  gallery.label.hidden=!event; // cadastro pela galeria sempre pertence à galeria
 }
 link.addEventListener('change',sync);sync();
 const progress=el('p','muted','Selecione uma ou várias fotos. Cada foto será comprimida para até 1 MB.');
 form(event?'Adicionar fotos ao evento':'Adicionar fotos',[field('Fotos',files),field('Data das fotos',date),field('Evento (opcional)',link),vis.label,gallery.label,notes,progress],async()=>{
  if(!files.files.length)throw Error('Selecione pelo menos uma foto.');
  const chosen=[...files.files];
  if(chosen.length>20)throw Error('Adicione até 20 fotos por vez.');
  const event_id=link.value||null;
  let saved=0;const failures=[];
  for(let i=0;i<chosen.length;i++){
   progress.textContent='Enviando '+(i+1)+' de '+chosen.length+'...';
   try{await addPhoto(chosen[i],date.value,visValue(vis),{event_id,in_gallery:event?gallery.input.checked:true,observation:observations[i]?.value.trim()||''});saved++}
   catch(err){failures.push(chosen[i].name+': '+err.message)}
  }
  filterYear=Number(date.value.slice(0,4));filterMonth=String(Number(date.value.slice(5,7)));filterPrivacy='all';
  await ctx.refresh();if(!event)ctx.navigate('photos');
  if(failures.length){
   ctx.toast(saved+' foto(s) salvas. '+failures.length+' falha(s).',true);
   alert('Fotos que não foram salvas:\n'+failures.join('\n'));
  }else ctx.toast(saved+' foto(s) salva(s).');
 });
}
function editPhoto(ctx,m){
 const date=input('date',photoDate(m));date.required=true;
 const vis=visibility(m,userId);
 const link=eventSelect(ctx,m.event_id||'');
 // preserve archived link rather than silently unlinking it
 if(m.event_id&&!ctx.data.events.some(e=>e.id===m.event_id)){const option=el('option','','Evento arquivado');option.value=m.event_id;link.append(option);link.value=m.event_id}
 const gallery=check('Incluir na área de Fotos',m.in_gallery!==false);
 const note=textarea(m.observation||'','Observação opcional');note.maxLength=2000;
 const owned=m.owner_id===userId;link.disabled=!owned;
 function sync(){
  const linked=ctx.data.events.find(e=>e.id===link.value);
  if(owned&&linked?.visibility==='private')vis.input.checked=true;
  vis.input.disabled=!owned||linked?.visibility==='private';
  if(!link.value){gallery.input.checked=true;gallery.input.disabled=true}else gallery.input.disabled=false;
 }
 link.addEventListener('change',sync);sync();
 form('Editar foto',[field('Data',date),field('Evento (opcional)',link),vis.label,gallery.label,field('Observação',note)],async()=>{
  await updateRow('memories',m,{memory_date:date.value,visibility:visValue(vis),event_id:link.value||null,in_gallery:gallery.input.checked,observation:note.value.trim()});
  await ctx.refresh();ctx.toast('Foto atualizada.');
 });
}
async function deletePhoto(ctx,m){
 if(!confirm('Excluir esta foto de todas as áreas? O arquivo também será removido.'))return;
 await ctx.run(async()=>{await removePhoto(m);closeModal();await ctx.refresh();ctx.toast('Foto excluída.')});
}
export function photosInYear(data,year){return galleryPhotos(data).filter(m=>Number(photoDate(m).slice(0,4))===year).sort((a,b)=>photoDate(b).localeCompare(photoDate(a)))}
