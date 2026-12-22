export function key(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function parts(s){return s.split('-').map(Number)}
export function utc(s){const [y,m,d]=parts(s);return new Date(Date.UTC(y,m-1,d))}
export function utcKey(d){return d.toISOString().slice(0,10)}
export function addDays(s,n){const d=utc(s);d.setUTCDate(d.getUTCDate()+n);return utcKey(d)}
export function diff(a,b){return Math.round((utc(b)-utc(a))/86400000)}
export function monthStart(s){return s.slice(0,7)+'-01'}
export function monthEnd(s){const [y,m]=parts(s);return utcKey(new Date(Date.UTC(y,m,0)))}
export function moveMonth(s,n){const [y,m]=parts(s);return utcKey(new Date(Date.UTC(y,m-1+n,1)))}
export function dayOfWeek(s){return utc(s).getUTCDay()}
export function format(s,opts={day:'numeric',month:'long'}){return utc(s).toLocaleDateString('pt-BR',{...opts,timeZone:'UTC'})}
export const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
export function firstWeekDay(s){return addDays(s,-dayOfWeek(s))}
export function dateRange(first,last){const arr=[];for(let k=first;k<=last;k=addDays(k,1))arr.push(k);return arr}
export function occurrences(event,first,last){
 const output=[];
 if(event.deleted_at||!event.start_date)return output;
 const start=event.start_date;
 const duration=Math.max(0,diff(start,event.end_date||start));
 const scanFirst=addDays(first,-duration);
 const until=event.recurrence_end||'9999-12-31';
 const [sy,sm,sd]=parts(start);
 const excluded=new Set(event.excluded_dates||[]);
 function add(s){
  if(s<start||s>until||excluded.has(s))return;
  const end=addDays(s,duration);
  if(s<=last&&end>=first)output.push({event,start:s,end,id:event.id+'@'+s});
 }
 if(!event.recurrence||event.recurrence==='none'){add(start);return output}
 if(event.recurrence==='daily'||event.recurrence==='weekly'){
  const step=event.recurrence==='daily'?1:7;
  const offset=Math.max(0,Math.ceil(diff(start,scanFirst)/step)*step);
  for(let s=addDays(start,offset);s<=last&&s<=until;s=addDays(s,step))add(s);
 }else{
  const step=event.recurrence==='monthly'?1:12;
  const [fy,fm]=parts(scanFirst);
  let n=Math.max(0,Math.floor(((fy-sy)*12+fm-sm)/step)*step);
  for(;;n+=step){
   const marker=new Date(Date.UTC(sy,sm-1+n,1));
   if(utcKey(marker)>last)break;
   const date=new Date(Date.UTC(marker.getUTCFullYear(),marker.getUTCMonth(),sd));
   if(date.getUTCMonth()===marker.getUTCMonth())add(utcKey(date));
  }
 }
 return output;
}
export function birthdayOccurrences(row,first,last){
 const output=[];
 const from=parts(first)[0], to=parts(last)[0];
 for(let year=from;year<=to;year++){
  // Aniversários de 29/2 aparecem em 28/2 nos anos não bissextos.
  let day=row.birth_day;
  const month=row.birth_month;
  if(month===2&&day===29&&new Date(Date.UTC(year,1,29)).getUTCMonth()!==1)day=28;
  const date=utcKey(new Date(Date.UTC(year,month-1,day)));
  if(date>=first&&date<=last)output.push({
   id:'birthday-'+row.id+'@'+date,start:date,end:date,birthday:row
  });
 }
 return output;
}
