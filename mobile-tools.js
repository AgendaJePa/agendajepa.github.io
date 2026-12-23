import { el,button,select,field,modal,closeModal } from './ui.js?v=0.4.0';

// Uma mesma barra de ações nos dois dispositivos. No celular, só os ícones.
const icons={
 plus:'<path d="M12 5v14M5 12h14"/>',
 filter:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="var(--light)"/><circle cx="15" cy="17" r="2.5" fill="var(--light)"/>',
 today:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 2.5 2.5 5-5"/>',
 prev:'<path d="m15 6-6 6 6 6"/>',
 next:'<path d="m9 6 6 6-6 6"/>',
 'event-edit':'<path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/><path d="m15 5 4 4M10 14l-1 4 4-1 8-8a2.8 2.8 0 0 0-4-4z"/>',
 'event-photos':'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="9.5" r="1.7"/><path d="m4 17 5-4 3 2.5 4-5 4 5"/>',
 'event-delete':'<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l.7 12a2 2 0 0 0 2 1.8h6.6a2 2 0 0 0 2-1.8L18 7M10 10v7m4-7v7"/>',
 'event-view':'<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.5"/>',
 edit:'<path d="m14 5 5 5M4 20l4.5-1 12-12a2 2 0 0 0-4-4l-12 12L4 20z"/>'
};
export function iconButton(icon,label,action,cls='secondary',withLabel=true){
 const b=button('',action,cls+' compact-action');
 b.setAttribute('aria-label',label);b.title=label;
 const svg=el('span','action-icon');
 svg.setAttribute('aria-hidden','true');
 svg.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">'+icons[icon]+'</svg>';
 b.append(svg);
 if(withLabel)b.append(el('span','action-label',label));
 return b;
}
export function filterItem(label,control,initial='all'){return {label,control,initial:String(initial)}}
export function openMobileFilters(items,apply){
 const body=el('div','mobile-filter-form');
 const copies=items.map(item=>{
  const options=Array.from(item.control.options).map(option=>[option.value,option.textContent]);
  const copy=select(options,item.control.value);body.append(field(item.label,copy));return copy;
 });
 const actions=el('div','actions mobile-filter-actions');
 actions.append(button('Limpar',()=>{
  copies.forEach((copy,i)=>{if(Array.from(copy.options).some(o=>o.value===items[i].initial))copy.value=items[i].initial});
 }),button('Aplicar',()=>{const values=copies.map(c=>c.value);closeModal();apply(values)},'primary'));
 body.append(actions);modal('Filtros',body);
}
export function mobileToolbar({title='',items=[],apply=()=>{},primaryLabel,primary,primaryIcon='plus',filterLabel='Filtros',showCount=true}={}){
 const bar=el('div','context-toolbar'+(title?'':' context-actions'));
 if(title)bar.append(el('h2','context-title',title));
 if(items.length){
  const count=items.reduce((n,item)=>n+Number(item.control.value!==item.initial),0);
  const filter=iconButton('filter',filterLabel,()=>openMobileFilters(items,apply),'secondary context-filter');
  if(showCount&&count){
   filter.classList.add('filters-active');
   filter.setAttribute('aria-label',filterLabel+', '+count+' ativos');
   filter.append(el('span','filter-count',count));
  }
  bar.append(filter);
 }
 if(primaryLabel&&primary)bar.append(iconButton(primaryIcon,primaryLabel.replace(/^\+\s*/,''),primary,'primary context-primary'));
 return bar;
}
