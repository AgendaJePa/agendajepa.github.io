export const $=id=>document.getElementById(id);
export function el(tag,cls,text){
 const e=document.createElement(tag);if(cls)e.className=cls;
 if(text!==undefined&&text!==null)e.textContent=String(text);return e;
}
export function button(text,fn,cls='secondary'){
 const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
}
export function panel(...content){const e=el('section','panel');e.append(...content);return e}
export function row(...content){const e=el('div','row');e.append(...content);return e}
export function heading(title,action){const e=el('div','section-head');e.append(el('h2','',title));if(action)e.append(action);return e}
export function empty(text){return el('p','empty',text)}
export function field(label,input){const f=el('label','field');f.append(el('span','',label),input);return f}
export function input(type,value='',placeholder=''){const e=el('input');e.type=type;e.value=value??'';e.placeholder=placeholder;return e}
export function textarea(value='',placeholder=''){const e=el('textarea');e.value=value??'';e.placeholder=placeholder;return e}
export function select(items,value){
 const e=el('select');for(const item of items){const o=el('option','',item[1]);o.value=item[0];e.append(o)}
 e.value=value??items[0]?.[0];return e;
}
export function check(text,value=false,disabled=false){
 const label=el('label','check');const i=input('checkbox');i.checked=value;i.disabled=disabled;label.append(i,el('span','',text));return {label,input:i}
}
export function fields(...content){const f=el('div','fields');f.append(...content);return f}
export function color(value){return /^#[0-9a-f]{6}$/i.test(value||'')?value:'#64748B'}
export function ink(c){
 const rgb=c.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#171717':'#fff';
}
let closeHook=null,formBusy=false;
export function modal(title,content,onClose=null){
 const d=$('modal');if(d.open)closeHook?.();
 closeHook=onClose;$('modal-title').textContent=title;
 $('modal-content').replaceChildren(content);if(!d.open)d.showModal();
}
export function closeModal(){if($('modal').open)$('modal').close()}
$('modal-close').onclick=()=>{if(!formBusy)closeModal()};
$('modal').addEventListener('cancel',e=>{if(formBusy)e.preventDefault()});
$('modal').addEventListener('close',()=>{closeHook?.();closeHook=null;});
export function form(title,content,save){
 const f=el('form');f.append(...content);
 const msg=el('p','message');const actions=el('div','actions');
 const cancel=button('Cancelar',closeModal);
 const submit=el('button','primary','Salvar');submit.type='submit';
 actions.append(cancel,submit);f.append(msg,actions);
 f.onsubmit=async e=>{
  e.preventDefault();formBusy=true;submit.disabled=true;cancel.disabled=true;$('modal-close').disabled=true;msg.textContent='Salvando...';
  try{await save();closeModal()}catch(err){msg.textContent=err.message||String(err)}
  finally{formBusy=false;submit.disabled=false;cancel.disabled=false;$('modal-close').disabled=false}
 };
 modal(title,f);return f;
}
export function visibility(current,userId,def='shared'){
 return check('Somente eu posso visualizar',
  (current?.visibility||def)==='private',!!current&&current.owner_id!==userId);
}
export function visValue(box){return box.input.checked?'private':'shared'}
export function badgeVisibility(record){return record.visibility==='private'?'🔒 Privado':'Compartilhado'}
