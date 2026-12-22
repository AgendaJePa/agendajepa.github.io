// A coluna progress é mantida no banco por compatibilidade, mas nunca exibida.
export function isRealized(dream){return dream.status==='completed'||Number(dream.progress)===100}
export function realizationPatch(dream,realized){
 return {status:realized?'completed':'pending',progress:realized?100:0,completed_at:realized?(dream?.completed_at||new Date().toISOString()):null}
}
export function dreamGroups(records,visibility='all'){
 const visible=records.filter(d=>d.status!=='cancelled'&&(visibility==='all'||d.visibility===visibility));
 const order=(a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999')||String(a.title).localeCompare(String(b.title),'pt-BR');
 return {pending:visible.filter(d=>!isRealized(d)).sort(order),realized:visible.filter(isRealized).sort((a,b)=>String(b.completed_at||'').localeCompare(String(a.completed_at||''))||order(a,b))};
}
