import { mobileToolbar,filterItem,desktopOnly,mobileOnly } from './mobile-tools.js?v=0.2.5';
import { addPhoto,removePhoto,downloadPhoto,updateRow,userId } from './api.js';
import { key,format,monthNames } from './dates.js';
import { el,button,panel,heading,row,empty,field,input,select,form,check,visValue,visibility,modal,closeModal,badgeVisibility } from './ui.js';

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
 box.append(placeholder,el('p','muted',format(photoDate(m),{day:'numeric',month:'long',year:'numeric'})+' · '+badgeVisibility(m)));
 let objectURL=null,closed=false;
 modal('Memória',box,()=>{closed=true;if(objectURL)URL.revokeObjectURL(objectURL)});
 downloadPhoto(m).then(blob=>{
  if(closed||!box.isConnected)return;
  objectURL=URL.createObjectURL(blob);
  const img=el('img','photo-preview');img.alt='Foto da memória';img.src=objectURL;
  placeholder.replaceWith(img);
 }).catch(error=>{if(!closed)placeholder.textContent=error.message;});
}

export function photoGrid(ctx,records,{editable=true}={}){
 const grid=el('div','photo-grid');
 for(const m of records){
  const card=el('article','photo-card');
  const picture=button('Carregando…',()=>openPhoto(ctx,m),'photo-image');
  picture.setAttribute('aria-label','Abrir foto de '+format(photoDate(m)));
  const caption=el('div','photo-caption');
  caption.append(el('strong','',format(photoDate(m))),el('small','',badgeVisibility(m)));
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
 const all=ctx.data.memories.slice().sort((a,b)=>photoDate(b).localeCompare(photoDate(a))||b.created_at.localeCompare(a.created_at));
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
 const filters=el('div','filter-row');filters.append(year,month,privacy);
 const top=el('div','toolbar');top.append(filters,button('+ Adicionar fotos',()=>openUpload(ctx),'primary'));
 root.append(mobileToolbar({items:[filterItem('Ano',year,String(key().slice(0,4))),filterItem('Mês',month),filterItem('Visibilidade',privacy)],apply:([y,m,v])=>{filterYear=Number(y);filterMonth=m;filterPrivacy=v;ctx.render()},primaryLabel:'+ Nova foto',primary:()=>openUpload(ctx)}),desktopOnly(top));
 if(!selected.length)root.append(panel(empty('Nenhuma foto neste período. Adicione uma memória.')));
 else if(filterMonth==='all'){
  const grouped=new Map();
  for(const m of selected){const k=photoDate(m).slice(0,7);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(m)}
  for(const [k,items]of grouped)root.append(panel(heading(format(k+'-01',{month:'long',year:'numeric'}),el('small','',items.length+' fotos')),photoGrid(ctx,items)));
 }else root.append(panel(heading(selected.length+' fotos'),photoGrid(ctx,selected)));
 root.append(el('p','note','As fotos são comprimidas antes do envio e armazenadas em um bucket privado. Fotos já baixadas por alguém não podem ser revogadas retroativamente.'));
}

export function openUpload(ctx){
 const files=input('file');files.accept='image/*';files.multiple=true;files.required=true;
 const date=input('date',key());date.required=true;
 const vis=check('Somente eu posso visualizar',false);
 const progress=el('p','muted','Selecione uma ou várias fotos. Cada foto será comprimida para até 1 MB.');
 form('Adicionar memórias',[field('Fotos',files),field('Data das memórias',date),vis.label,progress],async()=>{
  if(!files.files.length)throw Error('Selecione pelo menos uma foto.');
  const chosen=[...files.files];
  if(chosen.length>20)throw Error('Adicione até 20 fotos por vez.');
  let saved=0;const failures=[];
  for(let i=0;i<chosen.length;i++){
   progress.textContent='Enviando '+(i+1)+' de '+chosen.length+'...';
   try{await addPhoto(chosen[i],date.value,visValue(vis));saved++}
   catch(err){failures.push(chosen[i].name+': '+err.message)}
  }
  filterYear=Number(date.value.slice(0,4));filterMonth=String(Number(date.value.slice(5,7)));filterPrivacy='all';
  await ctx.refresh();ctx.navigate('photos');
  if(failures.length){
   // Fecha o seletor para evitar que os arquivos já enviados sejam duplicados.
   ctx.toast(saved+' foto(s) salvas. '+failures.length+' falha(s).',true);
   alert('Fotos que não foram salvas:\n'+failures.join('\n'));
  }else ctx.toast(saved+' foto(s) salva(s).');
 });
}

function editPhoto(ctx,m){
 const date=input('date',photoDate(m));date.required=true;
 const vis=visibility(m,userId);
 form('Editar memória',[field('Data',date),vis.label],async()=>{
  await updateRow('memories',m,{memory_date:date.value,visibility:visValue(vis)});
  await ctx.refresh();ctx.toast('Memória atualizada.');
 });
}
async function deletePhoto(ctx,m){
 if(!confirm('Excluir esta foto da galeria? O arquivo também será removido.'))return;
 await ctx.run(async()=>{await removePhoto(m);await ctx.refresh();ctx.toast('Foto excluída.')});
}
export function photosInYear(data,year){return data.memories.filter(m=>Number(photoDate(m).slice(0,4))===year).sort((a,b)=>photoDate(b).localeCompare(photoDate(a)))}
