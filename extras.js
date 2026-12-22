import { mobileToolbar,filterItem,desktopOnly,mobileOnly } from './mobile-tools.js?v=0.2.5';
import { createRow,updateRow,deleteRow,userId } from './api.js';
import { key,format,monthNames } from './dates.js';
import { renderDailyVerse } from './verses.js';
import { el,button,panel,row,heading,empty,input,textarea,select,field,fields,form,visibility,visValue,badgeVisibility,color,ink } from './ui.js';

let faithMode='gratitude',faithYear='all',faithMonth='all',faithPrivacy='all',birthdayMonth='all',categoryState='all';

export function openBirthday(ctx,b=null){
 const name=input('text',b?.name,'Nome do aniversariante');name.required=true;
 const d=input('number',b?.birth_day||1);d.min=1;d.max=31;d.required=true;
 const m=select(monthNames.map((month,i)=>[String(i+1),month]),String(b?.birth_month||1));
 const y=input('number',b?.birth_year||'');y.min=1;y.max=9999;
 const relation=input('text',b?.relationship,'Ex.: Família');
 const vis=visibility(b,userId);
 form(b?'Editar aniversariante':'Novo aniversariante',[field('Nome',name),fields(field('Dia',d),field('Mês',m)),field('Ano (opcional)',y),field('Relacionamento',relation),vis.label],async()=>{
  if(!name.value.trim())throw Error('Informe o nome.');
  const day=Number(d.value),month=Number(m.value);const limit=new Date(Date.UTC(2000,month,0)).getUTCDate();if(day>limit)throw Error('Data de aniversário inválida.');
  const data={name:name.value.trim(),birth_day:day,birth_month:month,birth_year:y.value?Number(y.value):null,relationship:relation.value.trim()||null,visibility:visValue(vis)};
  if(b)await updateRow('birthdays',b,data);else await createRow('birthdays',data);
  await ctx.refresh();ctx.toast('Aniversariante salvo.');
 });
}
export function renderBirthdays(ctx,root){
 const month=select([['all','Todos os meses'],...monthNames.map((m,i)=>[String(i+1),m])],birthdayMonth);
 month.setAttribute('aria-label','Filtrar mês de aniversário');month.onchange=()=>{birthdayMonth=month.value;ctx.render()};
 const desk=el('div','filter-row');desk.append(month);
 root.append(mobileToolbar({items:[filterItem('Mês',month)],apply:([m])=>{birthdayMonth=m;ctx.render()},primaryLabel:'+ Aniversariante',primary:()=>openBirthday(ctx)}));
 const list=panel(heading('Aniversariantes',desktopOnly(button('+ Aniversariante',()=>openBirthday(ctx),'primary'))),desktopOnly(desk));
 const birthdays=ctx.data.birthdays.filter(b=>birthdayMonth==='all'||Number(birthdayMonth)===b.birth_month).sort((a,b)=>a.birth_month-b.birth_month||a.birth_day-b.birth_day);
 if(!birthdays.length)list.append(empty('Nenhum aniversariante cadastrado.'));
 let last=0;
 for(const b of birthdays){
  if(last!==b.birth_month){list.append(el('h3','list-day',monthNames[b.birth_month-1]));last=b.birth_month}
  const it=el('div','item'),info=el('div','item-info');
  info.append(el('strong','',b.birth_day+'/'+String(b.birth_month).padStart(2,'0')+' · '+b.name),el('small','',[b.relationship,badgeVisibility(b)].filter(Boolean).join(' · ')));
  it.append(info,button('Editar',()=>openBirthday(ctx,b)),button('Excluir',()=>ctx.run(async()=>{if(confirm('Excluir aniversariante?')){await deleteRow('birthdays',b);await ctx.refresh()}}),'danger'));
  list.append(it);
 }
 root.append(list,el('p','note','Os aniversários aparecem automaticamente no calendário todos os anos. 29 de fevereiro aparece em 28 de fevereiro nos anos não bissextos.'));
}

export function openCategory(ctx,c=null){
 const name=input('text',c?.name,'Nome da categoria');name.required=true;
 const clr=input('color',color(c?.color||'#829B85'));
 const icon=input('text',c?.icon||'','Identificador opcional');
 const active=select([['yes','Ativa'],['no','Inativa']],c?.active===false?'no':'yes');
 form(c?'Editar categoria':'Nova categoria',[field('Nome',name),field('Cor',clr),field('Ícone (opcional)',icon),field('Situação',active)],async()=>{
  if(!name.value.trim())throw Error('Informe o nome.');
  const data={name:name.value.trim(),color:clr.value,icon:icon.value.trim()||null,active:active.value==='yes'};
  if(c)await updateRow('categories',c,data);else await createRow('categories',{...data,sort_order:Math.max(0,...ctx.data.categories.map(c=>c.sort_order||0))+1});
  await ctx.refresh();ctx.toast('Categoria salva.');
 });
}
export function renderCategories(ctx,root){
 const state=select([['all','Todas as categorias'],['active','Ativas'],['inactive','Inativas']],categoryState);
 state.setAttribute('aria-label','Filtrar situação de categoria');state.onchange=()=>{categoryState=state.value;ctx.render()};
 const desk=el('div','filter-row');desk.append(state);
 root.append(mobileToolbar({items:[filterItem('Situação',state)],apply:([v])=>{categoryState=v;ctx.render()},primaryLabel:'+ Nova categoria',primary:()=>openCategory(ctx)}));
 const list=panel(heading('Categorias de eventos',desktopOnly(button('+ Categoria',()=>openCategory(ctx),'primary'))),desktopOnly(desk));
 const visible=ctx.data.categories.filter(c=>categoryState==='all'||(categoryState==='active'?c.active!==false:c.active===false)).sort((a,b)=>a.sort_order-b.sort_order);
 if(!visible.length)list.append(empty('Nenhuma categoria encontrada.'));
 for(const c of visible){
  const it=el('div','item');const mark=el('span','tag',c.name);const clr=color(c.color);mark.style.background=clr;mark.style.color=ink(clr);
  const info=el('div','item-info');info.append(mark,el('small','',clr+' · '+(c.active?'Ativa':'Inativa')));
  it.append(info,button('Editar',()=>openCategory(ctx,c)));list.append(it)
 }
 root.append(list);
}

function openFaith(ctx,mode,record=null){
 const table=mode==='gratitude'?'gratitude':'spiritual_diary';
 const date=input('date',record?.entry_date||key());date.required=true;
 const title=input('text',record?.title,'Título opcional');
 const content=textarea(record?.content,mode==='gratitude'?'Hoje agradeço a Deus por...':'Minha reflexão, oração ou experiência...');content.required=true;
 const reference=input('text',record?.bible_reference,'Ex.: Salmos 23:1');
 const vis=visibility(record,userId,'private');
 const f=[field('Data',date)];
 if(mode!=='gratitude')f.push(field('Título',title),field('Referência bíblica',reference));
 f.push(field(mode==='gratitude'?'Gratidão':'Reflexão',content),vis.label);
 form(record?'Editar registro':mode==='gratitude'?'Registrar gratidão':'Nova reflexão',f,async()=>{
  if(!content.value.trim())throw Error('Escreva seu registro.');
  const data={entry_date:date.value,content:content.value.trim(),visibility:visValue(vis)};
  if(mode!=='gratitude')Object.assign(data,{title:title.value.trim()||null,bible_reference:reference.value.trim()||null});
  if(record)await updateRow(table,record,data);else await createRow(table,data);
  await ctx.refresh();ctx.toast('Registro salvo.');
 });
}
export function renderFaith(ctx,root){
 const years=new Set([String(key().slice(0,4)),...[...ctx.data.gratitude,...ctx.data.spiritual_diary].map(r=>r.entry_date.slice(0,4))]);if(faithYear!=='all')years.add(faithYear);
 const year=select([['all','Todos os anos'],...[...years].sort((a,b)=>Number(b)-Number(a)).map(y=>[y,y])],faithYear);
 const month=select([['all','Todos os meses'],...monthNames.map((m,i)=>[String(i+1),m])],faithMonth);
 const privacy=select([['all','Todos os registros'],['shared','Compartilhados'],['private','Meus privados']],faithPrivacy);
 year.setAttribute('aria-label','Filtrar ano');month.setAttribute('aria-label','Filtrar mês');privacy.setAttribute('aria-label','Filtrar visibilidade');
 year.onchange=()=>{faithYear=year.value;ctx.render()};month.onchange=()=>{faithMonth=month.value;ctx.render()};privacy.onchange=()=>{faithPrivacy=privacy.value;ctx.render()};
 const tools=mobileToolbar({items:[filterItem('Ano',year),filterItem('Mês',month),filterItem('Visibilidade',privacy)],apply:([y,m,v])=>{faithYear=y;faithMonth=m;faithPrivacy=v;ctx.render()},primaryLabel:faithMode==='gratitude'?'+ Gratidão':'+ Reflexão',primary:()=>openFaith(ctx,faithMode)});
 function modeButtons(){
  const switches=el('div','view-buttons faith-switch');
  switches.append(button('Gratidão',()=>{faithMode='gratitude';ctx.render()},faithMode==='gratitude'?'active':''),button('Diário espiritual',()=>{faithMode='spiritual_diary';ctx.render()},faithMode==='spiritual_diary'?'active':''));
  return switches;
 }
 root.append(tools,mobileOnly(modeButtons()),renderDailyVerse(ctx));
 const table=faithMode;
 const filterRow=el('div','filter-row');filterRow.append(year,month,privacy);
 const list=panel(heading(faithMode==='gratitude'?'Gratidão':'Diário espiritual',desktopOnly(button('+ Registrar',()=>openFaith(ctx,faithMode),'primary'))),desktopOnly(modeButtons()),desktopOnly(filterRow));
 const records=ctx.data[table].filter(r=>(faithYear==='all'||r.entry_date.slice(0,4)===faithYear)&&(faithMonth==='all'||Number(r.entry_date.slice(5,7))===Number(faithMonth))&&(faithPrivacy==='all'||r.visibility===faithPrivacy)).sort((a,b)=>b.entry_date.localeCompare(a.entry_date)||b.created_at.localeCompare(a.created_at));
 if(!records.length)list.append(empty('Nenhum registro ainda.'));
 for(const r of records){
  const it=el('div','item');const info=el('div','item-info');info.append(el('small','',format(r.entry_date,{day:'numeric',month:'long',year:'numeric'})+' · '+badgeVisibility(r)));
  if(r.title)info.append(el('strong','',r.title));if(r.bible_reference)info.append(el('small','',r.bible_reference));
  info.append(el('p','entry-content',r.content));
  it.append(info,button('Editar',()=>openFaith(ctx,table,r)),button('Excluir',()=>ctx.run(async()=>{if(confirm('Excluir este registro?')){await deleteRow(table,r);await ctx.refresh()}}),'danger'));list.append(it);
 }
 root.append(list)
}
