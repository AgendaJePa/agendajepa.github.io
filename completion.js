// Evento avulso usa o status existente. Evento recorrente guarda cada data.
export const recurring=event=>!!event.recurrence&&event.recurrence!=='none';
export function completedDates(event){
 const dates=new Set(event.completed_dates||[]);
 // Compatibilidade: o antigo status "Realizado" não distinguia ocorrências.
 // Interpreta como primeira ocorrência, não como todas as datas futuras.
 if(recurring(event)&&event.status==='completed')dates.add(event.start_date);
 return dates;
}
export function isCompleted(occ){
 const event=occ.event;
 if(!event||event.status==='cancelled')return false;
 return recurring(event)?completedDates(event).has(occ.start):event.status==='completed';
}
export function completionPatch(occ,done){
 const event=occ.event;
 if(!event||event.status==='cancelled')throw Error('Não é possível concluir um evento cancelado.');
 if(!recurring(event))return {status:done?'completed':'planned'};
 const dates=completedDates(event);
 if(done)dates.add(occ.start);else dates.delete(occ.start);
 const result={completed_dates:[...dates].sort()};
 if(event.status==='completed')result.status='planned'; // normaliza o legado mantendo a data individual
 return result;
}
export function matchesCompletion(occ,filter){
 if(filter==='all')return true;
 if(!occ.event)return false;
 if(filter==='cancelled')return occ.event.status==='cancelled';
 if(occ.event.status==='cancelled')return false;
 return filter==='completed'?isCompleted(occ):filter==='pending'?!isCompleted(occ):true;
}
