import { key,format } from './dates.js?v=0.4.0';
import { el,button,panel,heading } from './ui.js?v=0.4.0';

const SOURCE='https://www.biblegateway.com/';
const FEED='https://www.biblegateway.com/votd/get/?format=html&version=NVI-PT';
const VERSION='https://www.biblegateway.com/versions/index.php?action=getVersionInfo&vid=36&lang=2';
let memo=null;

function validString(s,max){return typeof s==='string'&&s.trim().length>0&&s.length<=max}
function normalize(v){
 if(!v||v.version_id!=='NVI-PT'||!validString(v.rawtext,10000)||!validString(v.reference,250)||!validString(v.display_ref,250))throw Error('Resposta inválida do serviço de versículos.');
 const y=Number(v.year),m=Number(v.month),d=Number(v.day);
 if(!Number.isInteger(y)||!Number.isInteger(m)||!Number.isInteger(d)||y<2000||y>2100||m<1||m>12||d<1||d>31)throw Error('Data do versículo inválida.');
 const date=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
 if(new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Data do versículo inválida.');
 const link=new URL('passage/',SOURCE);
 link.searchParams.set('search',v.reference);link.searchParams.set('version','NVI-PT');
 return {date,text:v.rawtext.trim(),reference:v.display_ref.trim(),url:link.href,copyright:validString(v.copyright,1000)?v.copyright:''};
}

function requestVerse(){
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');
  frame.hidden=true;frame.title='Consulta do versículo diário';frame.setAttribute('aria-hidden','true');
  // Nunca conceder allow-same-origin: o código remoto fica isolado do app.
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
  let timeout,done=false;
  function finish(error,value){
   if(done)return;done=true;clearTimeout(timeout);window.removeEventListener('message',receive);frame.remove();
   if(error)reject(error);else resolve(value);
  }
  function receive(e){
   if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='agenda-daily-verse')return;
   if(e.data.error){finish(Error('Serviço temporariamente indisponível.'));return}
   try{finish(null,normalize(e.data.verse))}catch(error){finish(error)}
  }
  window.addEventListener('message',receive);
  timeout=setTimeout(()=>finish(Error('Tempo de consulta esgotado.')),12000);
  frame.src=new URL('./verse-feed.html',import.meta.url).href;
  document.body.append(frame);
 });
}

function dailyVerse(force=false){
 const day=key(),now=Date.now();
 if(memo?.day===day&&(memo.loading||!force&&now<memo.until))return memo.promise;
 const entry={day,loading:true,until:0,promise:null};
 memo=entry;
 entry.promise=requestVerse().then(v=>{
  // Mesmo versículo durante o dia, sem recarregar a cada sincronização.
  // Caso o provedor ainda esteja em outra data, consulta novamente mais tarde.
  entry.until=v.date===day?Infinity:Date.now()+5*60*1000;
  return v;
 },error=>{entry.until=Date.now()+60*1000;throw error}).finally(()=>entry.loading=false);
 return entry.promise;
}

function externalLink(label,href){
 const a=el('a','',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function attribution(){
 const source=el('p','verse-source','Powered by ');
 source.append(externalLink('BibleGateway.com',SOURCE),' · ',externalLink('NVI',VERSION));
 return source;
}
function paintVerse(body,v){
 const meta=el('div','verse-meta');meta.append(externalLink(v.reference,v.url),'· NVI');
 const nodes=[el('blockquote','verse-quote',v.text),meta];
 if(v.date!==key())nodes.push(el('small','muted','Versículo disponibilizado em '+format(v.date,{day:'numeric',month:'long',year:'numeric'})+'.'));
 if(v.copyright)nodes.push(el('small','verse-source',v.copyright));
 nodes.push(attribution());body.replaceChildren(...nodes);
}

export function renderDailyVerse(ctx){
 const body=el('div','verse-body');body.setAttribute('aria-live','polite');
 const card=panel(heading('Versículo do dia'),body);
 function load(force=false){
  body.replaceChildren(el('p','muted','Buscando versículo NVI...'));
  dailyVerse(force).then(v=>{
   if(body.isConnected)paintVerse(body,v);
  }).catch(()=>{
   if(!body.isConnected)return;
   const content=[];
   // Preserva a consulta existente ao Supabase como alternativa opcional.
   if(ctx.verse?.verse_text&&ctx.verse.bible_version==='NVI'){
    content.push(el('blockquote','verse-quote',ctx.verse.verse_text),el('small','muted',ctx.verse.reference+' · NVI · Cadastro local'));
   }
   content.push(el('p','muted','Não foi possível consultar o versículo pela internet agora.'));
   const actions=el('div','row');actions.append(button('Tentar novamente',()=>load(true),'secondary verse-retry'),externalLink('Ler no Bible Gateway',FEED));
   content.push(actions,attribution());body.replaceChildren(...content);
  });
 }
 load();
 return card;
}
