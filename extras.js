import { createRow,updateRow,deleteRow,userId,readVerse } from './api.js';
import { key,format,monthNames } from './dates.js';
import { el,button,panel,row,heading,empty,input,textarea,select,field,fields,form,visibility,visValue,badgeVisibility,color,ink } from './ui.js';

const goalCats=['Família','Casal','Saúde','Espiritual','Trabalho/Estudos','Lazer','Outras'];
let faithMode='gratitude',goalFilter='all';
export function openGoal(ctx,g=null){
 const title=input('text',g?.title,'Ex.: Viajar em família');title.required=true;
 const desc=textarea(g?.description);
 const category=select(goalCats.map(s=>[s,s]),g?.category||'Família');
 const start=input('date',g?.start_date||key()),due=input('date',g?.due_date||'');
 const progress=input('number',g?.progress??0);progress.min=0;progress.max=100;progress.step=1;progress.required=true;
 const vis=visibility(g,userId);
 form(g?'Editar meta':'Nova meta',[field('Meta',title),field('Área',category),fields(field('Início',start),field('Prazo',due)),field('Progresso (%)',progress),field('Observações',desc),vis.label],async()=>{
  if(!title.value.trim())throw Error('Informe o título.');
  if(start.value&&due.value&&due.value<start.value)throw Error('Prazo inválido.');
  const p=Number(progress.value);
  const data={title:title.value.trim(),description:desc.value.trim()||null,category:category.value,start_date:start.value||null,due_date:due.value||null,progress:p,
    status:p===100?'completed':p>0?'in_progress':'pending',completed_at:p===100?(g?.completed_at||new Date().toISOString()):null,visibility:visValue(vis)};
  if(g)await updateRow('goals',g,data);else await createRow('goals',data);
  await ctx.refresh();ctx.toast('Meta salva.');
 });
}
export function renderGoals(ctx,root){
 const all=ctx.data.goals.filter(g=>g.status!=='cancelled');const done=all.filter(g=>g.status==='completed'||g.progress===100).length;
 const hero=el('div','hero');const info=el('div');info.append(el('h2','','Metas'),el('p','',done+' de '+all.length+' metas concluídas'));hero.append(info,el('span','floral','◎'));root.append(hero);
 const filter=select([['all','Todas'],['pending','Pendentes'],['completed','Concluídas'],['private','Minhas privadas']],goalFilter);
 filter.onchange=()=>{goalFilter=filter.value;ctx.render()};
 const list=panel(heading('Minhas metas e do casal',button('+ Nova meta',()=>openGoal(ctx),'primary')),filter);
 const chosen=all.filter(g=>goalFilter==='all'||goalFilter==='private'&&g.visibility==='private'||goalFilter==='completed'&&(g.status==='completed'||g.progress===100)||goalFilter==='pending'&&g.progress<100);
 if(!chosen.length)list.append(empty('Nenhuma meta encontrada.'));
 for(const g of chosen.sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'))){
  const it=el('div','item');const info=el('div','item-info');const title=el('strong','',g.title);
  if(g.progress===100)title.style.textDecoration='line-through';
  info.append(title,el('small','',[g.category,g.due_date?'Até '+format(g.due_date):'',badgeVisibility(g)].filter(Boolean).join(' · ')));
  const track=el('div','progress goal-progress');const fill=el('div');fill.style.width=Math.max(0,Math.min(100,g.progress))+'%';track.append(fill);info.append(track,el('small','',g.progress+'%'));
  it.append(button(g.progress===100?'✓':'○',()=>ctx.run(async()=>{
   const completed=g.progress!==100;
   await updateRow('goals',g,{progress:completed?100:0,status:completed?'completed':'pending',completed_at:completed?new Date().toISOString():null});await ctx.refresh();
  }),'secondary icon-button'),info,button('Editar',()=>openGoal(ctx,g)),button('Excluir',()=>ctx.run(async()=>{if(confirm('Excluir esta meta?')){await deleteRow('goals',g);await ctx.refresh()}}),'danger'));
  list.append(it);
 }
 root.append(list)
}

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
 const list=panel(heading('Aniversariantes',button('+ Aniversariante',()=>openBirthday(ctx),'primary')));
 const birthdays=ctx.data.birthdays.slice().sort((a,b)=>a.birth_month-b.birth_month||a.birth_day-b.birth_day);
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
 const list=panel(heading('Categorias de eventos',button('+ Categoria',()=>openCategory(ctx),'primary')));
 for(const c of ctx.data.categories.slice().sort((a,b)=>a.sort_order-b.sort_order)){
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
 const hero=el('div','hero');const intro=el('div');intro.append(el('h2','','Fé'),el('p','','Um espaço para agradecer e registrar sua caminhada com Deus.'));hero.append(intro,el('span','floral','✿'));root.append(hero);
 const verse=panel(heading('Versículo do dia'));
 if(ctx.verse){verse.append(el('p','entry-content',ctx.verse.verse_text),el('small','',ctx.verse.reference+' · '+ctx.verse.bible_version))}
 else{
  verse.append(el('p','note','A integração de versículos NVI ainda não foi ativada. Enquanto isso, leia a Bíblia online.'));
  const link=el('a','','Ler a Bíblia');link.href='https://www.biblegateway.com/';link.target='_blank';link.rel='noopener noreferrer';verse.append(link);
 }
 root.append(verse);
 const switches=el('div','view-buttons');
 switches.append(button('Gratidão',()=>{faithMode='gratitude';ctx.render()},faithMode==='gratitude'?'active':''),button('Diário espiritual',()=>{faithMode='spiritual_diary';ctx.render()},faithMode==='spiritual_diary'?'active':''));
 const table=faithMode;const list=panel(heading(faithMode==='gratitude'?'Gratidão':'Diário espiritual',button('+ Registrar',()=>openFaith(ctx,faithMode),'primary')),switches);
 const records=ctx.data[table].slice().sort((a,b)=>b.entry_date.localeCompare(a.entry_date)||b.created_at.localeCompare(a.created_at));
 if(!records.length)list.append(empty('Nenhum registro ainda.'));
 for(const r of records){
  const it=el('div','item');const info=el('div','item-info');info.append(el('small','',format(r.entry_date,{day:'numeric',month:'long',year:'numeric'})+' · '+badgeVisibility(r)));
  if(r.title)info.append(el('strong','',r.title));if(r.bible_reference)info.append(el('small','',r.bible_reference));
  info.append(el('p','entry-content',r.content));
  it.append(info,button('Editar',()=>openFaith(ctx,table,r)),button('Excluir',()=>ctx.run(async()=>{if(confirm('Excluir este registro?')){await deleteRow(table,r);await ctx.refresh()}}),'danger'));list.append(it);
 }
 root.append(list)
}
