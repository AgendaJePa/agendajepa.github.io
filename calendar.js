import { openEventPhotos } from './photos.js?v=0.4.0';
import { mobileToolbar,filterItem,iconButton } from './mobile-tools.js?v=0.4.1';
import { createRow,updateRow,deleteRow,userId } from './api.js?v=0.4.0';
import { key,addDays,monthStart,monthEnd,moveMonth,dayOfWeek,firstWeekDay,dateRange,format,occurrences,birthdayOccurrences,monthNames } from './dates.js?v=0.4.0';
import { el,button,panel,row,heading,empty,input,textarea,select,field,fields,form,visibility,visValue,color,ink,badgeVisibility,check } from './ui.js?v=0.4.0';

import { recurring,completedDates,isCompleted,completionPatch,matchesCompletion } from './completion.js?v=0.4.0';

let selected=key();
let view='month';
let filter='all';
let privacy='all';
let completionFilter='all';

const weekdays=['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];

function category(ctx,event){return ctx.data.categories.find(c=>c.id===event.category_id)}
function getColor(ctx,occ){return occ.birthday?'#EAB308':color(category(ctx,occ.event)?.color)}
function title(occ){return occ.birthday?'🎂 '+occ.birthday.name:occ.event.title}
function displayTime(occ){
 if(occ.birthday)return 'Aniversário';
 return occ.event.start_time?.slice(0,5)||'Dia inteiro';
}
function getOccurrences(ctx,first,last){
 const all=[];
 for(const event of ctx.data.events){
  if(filter!=='all'&&(event.category_id||'none')!==filter)continue;
  if(privacy!=='all'&&event.visibility!==privacy)continue;
  all.push(...occurrences(event,first,last));
 }
 if(filter==='all'||filter==='birthday'){
  for(const b of ctx.data.birthdays){
   if(privacy!=='all'&&b.visibility!==privacy)continue;
   all.push(...birthdayOccurrences(b,first,last));
  }
 }
 return all.filter(o=>matchesCompletion(o,completionFilter)).sort((a,b)=>a.start.localeCompare(b.start)||displayTime(a).localeCompare(displayTime(b))||title(a).localeCompare(title(b)));
}
function activeOn(occ,date){return occ.start<=date&&occ.end>=date}
function range(){
 if(view==='month'||view==='list')return [monthStart(selected),monthEnd(selected)];
 if(view==='week'){const first=firstWeekDay(selected);return[first,addDays(first,6)]}
 return[selected,selected];
}
function move(ctx,amount){
 if(view==='month'||view==='list')selected=moveMonth(selected,amount);
 else selected=addDays(selected,amount*(view==='week'?7:1));
 ctx.render();
}
function viewTitle(first,last){
 if(view==='month'||view==='list')return format(first,{month:'long',year:'numeric'});
 if(view==='week')return format(first,{day:'numeric',month:'short'})+' – '+format(last,{day:'numeric',month:'short',year:'numeric'});
 return format(first,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
function shortViewTitle(first,last){
 const month=d=>monthNames[Number(d.slice(5,7))-1]+'.';
 if(view==='month'||view==='list')return month(first)+' '+first.slice(0,4);
 if(view==='day')return Number(first.slice(-2))+' '+month(first)+' '+first.slice(0,4);
 if(first.slice(0,7)===last.slice(0,7))return Number(first.slice(-2))+'–'+Number(last.slice(-2))+' '+month(last)+' '+last.slice(0,4);
 if(first.slice(0,4)===last.slice(0,4))return first.slice(8,10)+'/'+first.slice(5,7)+'–'+last.slice(8,10)+'/'+last.slice(5,7)+'/'+last.slice(2,4);
 return first.slice(8,10)+'/'+first.slice(5,7)+'/'+first.slice(2,4)+'–'+last.slice(8,10)+'/'+last.slice(5,7)+'/'+last.slice(2,4);
}
function renderRow(ctx,occ,date=occ.end){
 const e=el('div','event-row');const bar=el('div','event-bar');bar.style.background=getColor(ctx,occ);
 const main=el('div','event-main');
 const info=el('div','item-info');
 const done=isCompleted(occ);
 e.classList.toggle('event-completed',done);
 e.classList.toggle('past-event',date<key());
 info.append(el('strong','',title(occ)));
 const details=occ.birthday?[badgeVisibility(occ.birthday)]:[
 displayTime(occ),category(ctx,occ.event)?.name||'Sem categoria',
 badgeVisibility(occ.event),occ.event.status==='cancelled'?'Cancelado':done?'Feito':'Pendente',
 occ.event.recurrence!=='none'?'Recorrente':''
 ];
 info.append(el('small','',details.filter(Boolean).join(' · ')));
 e.append(bar);
 if(!occ.birthday&&occ.event.status!=='cancelled'){
  const tick=el('input','event-check');tick.type='checkbox';tick.checked=done;
  tick.setAttribute('aria-label',(done?'Marcar como pendente: ':'Marcar como feito: ')+title(occ));
  tick.title=done?'Desmarcar conclusão':'Marcar como feito';
  tick.onchange=()=>{
   const desired=tick.checked;tick.disabled=true;
   ctx.run(async()=>{
    try{
     await updateRow('events',occ.event,completionPatch(occ,desired));
     await ctx.refresh();ctx.toast(desired?'Compromisso concluído!':'Compromisso marcado como pendente.');
    }catch(error){tick.checked=!desired;throw error}
    finally{tick.disabled=false}
   });
  };
  main.append(tick);
 }
 main.append(info);e.append(main);
 const actions=el('div','event-actions');
 if(!occ.birthday){
  actions.append(iconButton('event-edit','Editar evento',()=>openEvent(ctx,occ.event,occ.start),'secondary event-action',false));
  const count=ctx.data.memories.filter(m=>m.event_id===occ.event.id).length;
  const photos=iconButton('event-photos',count?'Fotos ('+count+')':'Fotos',()=>openEventPhotos(ctx,occ.event,occ.start),'secondary event-action',false);
  if(count)photos.append(el('span','event-photo-count',count));
  actions.append(photos,iconButton('event-delete','Excluir evento',()=>deleteEvent(ctx,occ),'danger event-action',false));
 }else actions.append(iconButton('event-view','Ver aniversário',()=>ctx.navigate('birthdays'),'secondary event-action',false));
 e.append(actions);
 return e;
}
function selectCell(date,all,ctx){
 selected=date;ctx.render();
}
function dayCell(ctx,date,all,other=false){
 const cell=button('',()=>selectCell(date,all,ctx),'day');
 if(other)cell.classList.add('other');if(date===selected)cell.classList.add('selected');if(date===key())cell.classList.add('today');
 cell.setAttribute('aria-label',format(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
 cell.append(el('span','number',Number(date.slice(-2))));
 const matches=all.filter(o=>activeOn(o,date));
 const limit=view==='week'?7:3;
 matches.slice(0,limit).forEach(o=>{
  const e=el('span','chip',(isCompleted(o)?'✓ ':'')+(view==='week'&&o.event?.start_time?o.event.start_time.slice(0,5)+' ':'')+title(o));
  if(date<key())e.classList.add('past-event');
  const c=getColor(ctx,o);e.style.background=c;e.style.color=ink(c);
  if(o.event?.status==='cancelled'||isCompleted(o))e.style.textDecoration='line-through';
  cell.append(e);
 });
 if(matches.length>limit)cell.append(el('span','extra','+'+(matches.length-limit)));
 return cell;
}

export function renderCalendar(ctx,root){
 const [first,last]=range();
 const top=el('div','toolbar calendar-toolbar');
 const period=el('h2','calendar-period');
 period.title=viewTitle(first,last);
 period.setAttribute('aria-label',period.title);
 period.append(el('span','period-long',period.title),el('span','period-short',shortViewTitle(first,last)));
 const nav=row(iconButton('prev','Período anterior',()=>move(ctx,-1),'secondary',false),period,iconButton('next','Próximo período',()=>move(ctx,1),'secondary',false));
 const today=iconButton('today','Hoje',()=>{selected=key();ctx.render()},'secondary calendar-today');
 today.setAttribute('aria-label','Voltar para hoje');today.title='Voltar para hoje';
 nav.classList.add('calendar-nav');
 const switches=el('div','view-buttons calendar-views');
 for(const [id,name] of [['month','Mês'],['week','Semana'],['day','Dia'],['list','Lista']]){
  const b=button(name,()=>{view=id;ctx.render()},id===view?'active':'');b.setAttribute('aria-pressed',String(id===view));switches.append(b)
 }
 const filters=el('div','filter-row');
 const cats=ctx.data.categories.slice().sort((a,b)=>a.sort_order-b.sort_order);
 const c=select([['all','Todas as categorias'],['none','Sem categoria'],['birthday','Aniversários'],...cats.map(c=>[c.id,c.name])],filter);
 c.setAttribute('aria-label','Filtrar categoria');c.onchange=()=>{filter=c.value;ctx.render()};
 const p=select([['all','Todos os eventos'],['shared','Compartilhados'],['private','Meus privados']],privacy);
 p.setAttribute('aria-label','Filtrar visibilidade');p.onchange=()=>{privacy=p.value;ctx.render()};
 const f=select([['all','Todas as situações'],['pending','Pendentes'],['completed','Concluídos'],['cancelled','Cancelados']],completionFilter);
 f.setAttribute('aria-label','Filtrar conclusão');f.onchange=()=>{completionFilter=f.value;ctx.render()};filters.append(c,p,f);
 const tools=mobileToolbar({items:[filterItem('Categoria',c),filterItem('Visibilidade',p),filterItem('Situação',f)],apply:([cat,vis,state])=>{filter=cat;privacy=vis;completionFilter=state;ctx.render()},primaryLabel:'+ Novo evento',primary:()=>openEvent(ctx)});
 const line=el('div','calendar-action-line');
 line.append(nav,today,tools);
 top.append(line,switches);
 root.append(top);
 if(view==='month'||view==='week'){
  const layout=el('div','calendar-layout'), grid=el('div','calendar-grid'+(view==='week'?' week-grid':''));
  const start=view==='month'?firstWeekDay(first):first;
  const end=view==='month'?addDays(firstWeekDay(last),6):last;
  const all=getOccurrences(ctx,start,end);
  weekdays.forEach(w=>grid.append(el('div','weekday',w)));
  dateRange(start,end).forEach(d=>grid.append(dayCell(ctx,d,all,view==='month'&&d.slice(0,7)!==first.slice(0,7))));
  const daily=panel(heading(format(selected)));daily.classList.add('event-panel');
  const matched=all.filter(o=>activeOn(o,selected));
  if(!matched.length)daily.append(empty('Nenhum compromisso neste dia.'));
  else matched.forEach(o=>daily.append(renderRow(ctx,o,selected)));
  const calendarPanel=panel(grid);calendarPanel.classList.add('calendar-panel');layout.append(calendarPanel,daily);root.append(layout);
 }else {
  const all=getOccurrences(ctx,first,last);
  const list=panel(heading(view==='day'?'Compromissos':'Eventos do mês'));list.classList.add('event-panel');
  if(!all.length)list.append(empty('Nenhum compromisso neste período.'));
  if(view==='day')all.forEach(o=>list.append(renderRow(ctx,o,selected)));
  else{
   let prev='';
   for(const o of all){
    const date=o.start<first?first:o.start;
    if(date!==prev){list.append(el('h3','list-day',format(date,{weekday:'long',day:'numeric',month:'long'})));prev=date}
    list.append(renderRow(ctx,o));
   }
  }
  root.append(list);
 }
}

export function openEvent(ctx,current=null,occurrenceDate=null){
 const titleInput=input('text',current?.title,'Ex.: Jantar com a Paty');titleInput.required=true;titleInput.maxLength=160;
 const start=input('date',current?.start_date||selected);start.required=true;
 const time=input('time',current?.start_time?.slice(0,5));
 const end=input('date',current?.end_date||'');
 const endTime=input('time',current?.end_time?.slice(0,5));
 const loc=input('text',current?.location,'Endereço ou local');
 const desc=textarea(current?.description,'Observações');
 const recurrence=select([['none','Não repetir'],['daily','Diariamente'],['weekly','Semanalmente'],['monthly','Mensalmente'],['yearly','Anualmente']],current?.recurrence||'none');
 const recurrenceEnd=input('date',current?.recurrence_end||'');
 const status=select([['planned','Planejado'],['confirmed','Confirmado'],['cancelled','Cancelado']],current?.status==='completed'?'planned':current?.status||'planned');
 const complete=check('Concluído (feito)',!!current&&isCompleted({event:current,start:current.start_date}));
 function refreshCompletionField(){complete.label.hidden=recurrence.value!=='none'||status.value==='cancelled'}
 recurrence.addEventListener('change',refreshCompletionField);status.addEventListener('change',refreshCompletionField);refreshCompletionField();
 const vis=visibility(current,userId);
 let cat=current?.category_id||null;
 const categoryButtons=el('div','cat-grid');
 function drawCats(){
  categoryButtons.replaceChildren();
  const active=ctx.data.categories.filter(c=>c.active||c.id===cat).sort((a,b)=>a.sort_order-b.sort_order);
  for(const c of [{id:null,name:'Sem categoria',color:'#E3EBDF'},...active]){
   const b=button(c.name,()=>{cat=c.id;drawCats()},'category-button'+(cat===c.id?' active':''));
   const value=color(c.color);b.style.background=value;b.style.color=ink(value);
   b.setAttribute('aria-pressed',String(cat===c.id));categoryButtons.append(b)
  }
 }
 drawCats();
 const details=el('details');details.append(el('summary','','Mais informações'),fields(field('Data final',end),field('Horário final',endTime)),field('Local',loc),field('Observações',desc),fields(field('Repetição',recurrence),field('Repetir até',recurrenceEnd)),field('Status',status));
 if(current&&(current.end_date||current.recurrence!=='none'||current.description||current.location))details.open=true;
 const items=[field('O que vamos fazer?',titleInput),fields(field('Data',start),field('Horário opcional',time)),el('p','eyebrow','Categoria'),categoryButtons,vis.label,complete.label,details];
 if(current)items.push(el('p','note','Para adicionar fotos, salve as mudanças e use o botão Fotos no evento.'));
 if(current&&recurring(current))items.unshift(el('p','note','Editar altera a série inteira. Para concluir apenas uma ocorrência, use o check na agenda.'));
 form(current?'Editar evento':'Novo evento',items,async()=>{
  const title=titleInput.value.trim();if(!title)throw Error('Informe o título.');
  if(end.value&&end.value<start.value)throw Error('A data final não pode ser anterior à inicial.');
  if(endTime.value&&!time.value)throw Error('Informe o horário inicial.');
  if(endTime.value&&endTime.value<time.value&&(!end.value||end.value===start.value))throw Error('O horário final deve ser após o inicial.');
  if(recurrenceEnd.value&&recurrenceEnd.value<start.value)throw Error('A repetição deve terminar depois da data inicial.');
  const values={
   title,start_date:start.value,end_date:end.value||null,start_time:time.value||null,end_time:endTime.value||null,
   all_day:!time.value,location:loc.value.trim()||null,description:desc.value.trim()||null,
   category_id:cat,visibility:visValue(vis),recurrence:recurrence.value,
   recurrence_end:recurrence.value==='none'?null:recurrenceEnd.value||null,
   status:status.value==='cancelled'?'cancelled':recurrence.value==='none'&&complete.input.checked?'completed':status.value
  };
  if(current){
   if(recurrence.value!=='none'&&current.status==='completed'){
    const dates=completedDates(current);dates.add(current.start_date);
    values.completed_dates=[...dates].sort();
   }
   await updateRow('events',current,values);
  }else await createRow('events',values);
  selected=start.value;await ctx.refresh();ctx.toast(current?'Evento atualizado.':'Evento salvo.');
 });
}

async function deleteEvent(ctx,occ){
 const event=occ.event;
 if(event.recurrence!=='none'){
  const choice=window.prompt('Digite 1 para excluir somente esta ocorrência ou 2 para excluir toda a série.','1');
  if(choice==='1'){
   await ctx.run(async()=>{await updateRow('events',event,{excluded_dates:[...new Set([...(event.excluded_dates||[]),occ.start])]});await ctx.refresh();ctx.toast('Ocorrência excluída.')});
  }else if(choice==='2'&&confirm('Excluir todas as ocorrências desta série?')){
   await ctx.run(async()=>{await deleteRow('events',event);await ctx.refresh();ctx.toast('Série excluída.')});
  }
 }else if(confirm('Excluir este evento?')){
  await ctx.run(async()=>{await deleteRow('events',event);await ctx.refresh();ctx.toast('Evento excluído.')});
 }
}
