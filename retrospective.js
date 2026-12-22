import { mobileToolbar,filterItem,desktopOnly,mobileOnly } from './mobile-tools.js?v=0.2.5';
import { key,monthNames,occurrences,dateRange } from './dates.js';
import { el,button,panel,heading,empty,select,field,textarea,form,color } from './ui.js';
import { photosInYear,photoGrid } from './photos.js?v=0.2.5';
import { isCompleted } from './completion.js?v=0.2.4';
import { openSlideshow } from './slideshow.js?v=0.2.4';
import { createRow,updateRow,userId } from './api.js';

let year=Number(key().slice(0,4)),showAll=false,reflectMode='shared';

function stat(label,value,detail=''){const e=el('div','stat');e.append(el('span','',label),el('strong','',value));if(detail)e.append(el('span','',detail));return e}

function monthlyChart(counts){
 const max=Math.max(1,...counts);
 const chart=el('div','chart-bars');
 counts.forEach((v,i)=>{
  const column=el('div','chart-column'),track=el('div','column-track'),fill=el('div','column-fill');
  fill.style.height=(v/max*100)+'%';
  column.append(el('small','',v),track,el('small','',monthNames[i]));track.append(fill);
  chart.append(column);
 });
 return chart;
}
function breakdown(list){
 const wrap=el('div');
 if(!list.length)return empty('Nenhum evento no período.');
 const max=Math.max(1,...list.map(v=>v.count));
 list.forEach(item=>{
  const line=el('div','chart-row'),track=el('div','progress'),fill=el('div');
  fill.style.width=item.count/max*100+'%';fill.style.background=item.color;track.append(fill);line.append(el('span','',item.name),track,el('strong','',item.count));wrap.append(line);
 });
 return wrap;
}
function reflections(ctx,root){
 const selected=ctx.data.annual_reflections.find(r=>r.year===year&&r.visibility===reflectMode&&(reflectMode==='shared'||r.owner_id===userId));
 const modes=el('div','view-buttons');for(const [id,label]of [['shared','Do casal'],['private','Somente eu']])modes.append(button(label,()=>{reflectMode=id;ctx.render()},reflectMode===id?'active':''));
 const rec=panel(heading('Reflexões de '+year,button(selected?'Editar':'Escrever',()=>editReflection(ctx,selected),'primary')),modes);
 const items=[['achievements','Conquistas e alegrias'],['gratitude','Motivos de gratidão'],['lessons','Lições aprendidas'],['next_year','Sonhos e planos para '+(year+1)]];
 if(!selected)rec.append(empty('Registre o que tornou este ano especial.'));
 else for(const [name,label]of items){rec.append(el('h3','list-day',label),el('p','entry-content',selected[name]||'Ainda não preenchido.'))}
 root.append(rec);
}
function editReflection(ctx,r){
 const fields=[['achievements','Conquistas e alegrias'],['gratitude','Motivos de gratidão'],['lessons','Lições aprendidas'],['next_year','Sonhos e planos para '+(year+1)]];
 const controls=Object.fromEntries(fields.map(([n,l])=>[n,textarea(r?.[n]||'',l)]));
 form('Reflexões de '+year+' · '+(reflectMode==='shared'?'Do casal':'Somente eu'),fields.map(([n,l])=>field(l,controls[n])),async()=>{
  const data=Object.fromEntries(Object.entries(controls).map(([n,c])=>[n,c.value.trim()]));
  if(r)await updateRow('annual_reflections',r,data);
  else await createRow('annual_reflections',{...data,year,visibility:reflectMode});
  await ctx.refresh();ctx.toast('Reflexões salvas.');
 });
}

export function renderRetrospective(ctx,root){
 const allYears=new Set([year,Number(key().slice(0,4)),Number(key().slice(0,4))+1]);
 for(const r of ctx.data.events)allYears.add(Number(r.start_date.slice(0,4)));
 for(const r of ctx.data.memories)allYears.add(Number((r.memory_date||r.created_at).slice(0,4)));
 for(const r of ctx.data.annual_reflections)allYears.add(r.year);
 const yearPicker=select([...allYears].sort((a,b)=>b-a).map(y=>[String(y),String(y)]),String(year));
 yearPicker.setAttribute('aria-label','Ano da retrospectiva');yearPicker.onchange=()=>{year=Number(yearPicker.value);showAll=false;ctx.render()};
 const top=el('div','toolbar');top.append(el('h2','','Retrospectiva '+year),yearPicker);
 const currentReflection=ctx.data.annual_reflections.find(r=>r.year===year&&r.visibility===reflectMode&&(reflectMode==='shared'||r.owner_id===userId));
 root.append(mobileToolbar({items:[filterItem('Ano',yearPicker,String(key().slice(0,4)))],filterLabel:'Filtro · '+year,showCount:false,apply:([y])=>{year=Number(y);showAll=false;ctx.render()},primaryLabel:currentReflection?'Editar reflexão':'+ Reflexão',primary:()=>editReflection(ctx,currentReflection)}),desktopOnly(top));
 const hero=el('div','hero'),intro=el('div');intro.append(el('h2','','Um ano de histórias'),el('p','','Celebrando os momentos, aprendizados e bênçãos que vivemos.'));hero.append(intro,el('span','floral','✿'));root.append(hero);
 const first=year+'-01-01',last=year+'-12-31';
 const monthCounts=Array(12).fill(0),counts=new Map(),days=new Set();
 let eventCount=0,completedCount=0;
 for(const event of ctx.data.events){
  if(event.status==='cancelled')continue;
  const occs=occurrences(event,first,last);
  for(const o of occs){
   const start=o.start<first?first:o.start,end=o.end>last?last:o.end;
   for(const date of dateRange(start,end))days.add(date);
   // Conta uma vez cada ocorrência que começa dentro do ano.
   if(o.start<first||o.start>last)continue;
   eventCount++;if(isCompleted(o))completedCount++;monthCounts[Number(o.start.slice(5,7))-1]++;
   const cat=ctx.data.categories.find(c=>c.id===event.category_id);
   const id=cat?.id||'none';
   if(!counts.has(id))counts.set(id,{name:cat?.name||'Sem categoria',color:color(cat?.color),count:0});
   counts.get(id).count++;
  }
 }
 const photos=photosInYear(ctx.data,year);
 const goals=ctx.data.goals.filter(g=>{
  const start=g.start_date||g.created_at.slice(0,10);
  const due=g.due_date||start;
  return g.status!=='cancelled'&&start<=last&&due>=first;
 });
 const concluded=goals.filter(g=>g.completed_at&&g.completed_at.slice(0,10)<=last&&g.completed_at.slice(0,10)>=first).length;
 const stats=el('div','stat-grid');stats.append(stat('Eventos do ano',eventCount,completedCount+' feitos · '+(eventCount-completedCount)+' pendentes'),stat('Dias com compromissos',days.size),stat('Sonhos realizados',concluded+'/'+goals.length,'Sonhos do período'),stat('Fotos registradas',photos.length));root.append(stats);
 const charts=el('div','charts');charts.append(panel(heading('Eventos por mês'),monthlyChart(monthCounts)),panel(heading('Eventos por categoria'),breakdown([...counts.values()].sort((a,b)=>b.count-a.count))));root.append(charts);
 const galleryActions=el('div','row gallery-actions');
 if(photos.length)galleryActions.append(button('▶ Apresentação',()=>openSlideshow(photos,year),'primary'));
 if(photos.length>24)galleryActions.append(button(showAll?'Mostrar menos':'Ver todas ('+photos.length+')',()=>{showAll=!showAll;ctx.render()}));
 const gallery=panel(heading('Galeria de '+year,galleryActions));
 if(photos.length)gallery.append(photoGrid(ctx,showAll?photos:photos.slice(0,24),{editable:false}));
 else gallery.append(empty('Nenhuma memória registrada neste ano.'));
 root.append(gallery);
 const byMonth=new Array(12).fill(0);for(const m of photos)byMonth[Number((m.memory_date||m.created_at).slice(5,7))-1]++;
 if(photos.length)root.append(panel(heading('Memórias por mês'),monthlyChart(byMonth)));
 reflections(ctx,root);
 root.append(el('p','note','Indicadores consideram apenas os registros que sua conta pode consultar. Aniversários são exibidos no calendário, mas não contados como compromissos. Eventos recorrentes contam uma vez por ocorrência. Sonhos consideram o intervalo de datas e a realização registrada dentro do ano.'));
}
