import { el,button,select,field,modal,closeModal } from './ui.js';

// Mantém os controles de desktop intactos e reutiliza as mesmas opções no celular.
export function desktopOnly(node){node.classList.add('desktop-only');return node}
export function mobileOnly(node){node.classList.add('mobile-only');return node}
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
export function mobileToolbar({items=[],apply=()=>{},primaryLabel,primary,filterLabel='Filtros',showCount=true}={}){
 const bar=el('div','mobile-only mobile-tools');
 if(items.length){
  const count=items.reduce((n,item)=>n+Number(item.control.value!==item.initial),0);
  const filter=button(filterLabel+(showCount&&count?' · '+count:''),()=>openMobileFilters(items,apply),'secondary mobile-filter-button');
  filter.setAttribute('aria-label',filterLabel+(count?', '+count+' ativos':''));bar.append(filter);
 }
 if(primaryLabel&&primary)bar.append(button(primaryLabel,primary,'primary mobile-primary-button'));
 return bar;
}
