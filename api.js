import { supabase } from './supabase.js';

export const db = supabase;
export let userId = null;
export let familyId = null;
export const BUCKET = 'agenda-memories';

function checked(result) {
 if (result.error) throw new Error(result.error.message);
 return result.data;
}

export function displayName(profile,user) {
 const metadata=user?.user_metadata||{};
 const identity=user?.identities?.find(i=>i.provider==='google')?.identity_data||{};
 const candidates=[profile,metadata.full_name,metadata.name,metadata.given_name,identity.full_name,identity.name,identity.given_name];
 const name=candidates.find(n=>typeof n==='string'&&n.trim()&&!/^(usuário|usuario|user)$/i.test(n.trim()));
 if(name)return name.trim().split(/\s+/)[0];
 const email=user?.email||metadata.email||identity.email||'';
 const first=email.split('@')[0].split(/[._+\-\d]/)[0];
 return first?first.charAt(0).toUpperCase()+first.slice(1):'usuário';
}

export async function authContext() {
 const session = checked(await db.auth.getSession()).session;
 if (!session) return null;
 const user = checked(await db.auth.getUser()).user;
 userId = user.id;
 const member = checked(await db.from('family_members').select('family_id,role').eq('user_id',userId).maybeSingle());
 if (!member) return {blocked:true};
 familyId = member.family_id;
 const [profile,family] = await Promise.all([
 db.from('profiles').select('full_name').eq('id',userId).maybeSingle(),
 db.from('families').select('name').eq('id',familyId).maybeSingle()
 ]);
 return {user, member, name:displayName(checked(profile)?.full_name,user), family:checked(family)?.name || 'Família'};
}

export async function signIn() {
 checked(await db.auth.signInWithOAuth({provider:'google',options:{
  redirectTo:location.origin + location.pathname,
  queryParams:{prompt:'select_account'}
 }}));
}

export async function signOut() {
 checked(await db.auth.signOut());
 location.reload();
}

export async function readRows(table, soft=true) {
 const all=[];
 const step=500;
 for(let start=0;;start+=step) {
  let q=db.from(table).select('*').eq('family_id',familyId);
  if(soft) q=q.is('deleted_at',null);
  const page=checked(await q.order('id').range(start,start+step-1)) || [];
  all.push(...page);
  if(page.length<step) return all;
 }
}

export async function loadAll() {
 const tables=['categories','events','birthdays','goals','gratitude','spiritual_diary','memories','annual_reflections'];
 const rows=await Promise.all(tables.map(t=>readRows(t,t!=='categories')));
 return Object.fromEntries(tables.map((t,i)=>[t,rows[i]]));
}

export async function readVerse(date) {
 return checked(await db.from('daily_verses').select('reference,verse_text,bible_version,source_url')
 .eq('verse_date',date).eq('bible_version','NVI').maybeSingle());
}

export async function createRow(table, fields) {
 return checked(await db.from(table).insert({...fields,family_id:familyId}).select('*').single());
}

export async function updateRow(table, row, fields) {
 let q=db.from(table).update(fields).eq('id',row.id).eq('family_id',familyId);
 if(row.version!=null) q=q.eq('version',row.version);
 const items=checked(await q.select('id'));
 if(!items.length) throw new Error('O registro mudou ou não está mais disponível. Atualize a agenda e tente novamente.');
 return items[0];
}

export function deleteRow(table,row) {
 return updateRow(table,row,{deleted_at:new Date().toISOString()});
}

export async function addPhoto(file,date,visibility,{event_id=null,in_gallery=true,observation=''}={}) {
 const blob=await compressPhoto(file);
 const id=crypto.randomUUID();
 const path=familyId+'/'+userId+'/'+id+'.jpg';
 // O arquivo só pode ser enviado se houver uma referência autorizada.
 const row=await createRow('memories',{
  id,object_path:path,memory_date:date,visibility,
  file_name:file.name,file_size:blob.size,mime_type:'image/jpeg',event_id,in_gallery,observation
 });
 try {
  checked(await db.storage.from(BUCKET).upload(path,blob,{
   contentType:'image/jpeg',upsert:false,cacheControl:'0'
  }));
 }catch(error){
  // Retira a referência da galeria caso o upload não tenha sido concluído.
  try {await deleteRow('memories',row);}catch{}
  throw error;
 }
 return row;
}

async function compressPhoto(file) {
 if(!file.type.startsWith('image/')) throw new Error('Selecione uma imagem.');
 if(file.size>25*1024*1024) throw new Error('Escolha uma foto de até 25 MB.');
 const url=URL.createObjectURL(file);
 try {
  const image=new Image();
  await new Promise((resolve,reject)=>{
   image.onload=resolve;
   image.onerror=()=>reject(new Error('Não consegui abrir esta imagem. Use JPG, PNG ou WebP.'));
   image.src=url;
  });
  const canvas=document.createElement('canvas');
  const longest=Math.max(image.naturalWidth,image.naturalHeight);
  for(const max of [1600,1280,960,720]) {
   const scale=Math.min(1,max/longest);
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78));
   if(blob && blob.size<=1000000) return blob;
  }
  throw new Error('Não foi possível comprimir a foto abaixo de 1 MB.');
 }finally{ URL.revokeObjectURL(url); }
}

export async function downloadPhoto(row) {
 // Download autenticado: não há URL pública nem token compartilhável.
 return checked(await db.storage.from(BUCKET).download(row.object_path));
}

export async function removePhoto(row) {
 // A política Storage autoriza o arquivo enquanto o registro está ativo.
 checked(await db.storage.from(BUCKET).remove([row.object_path]));
 await deleteRow('memories',row);
}
