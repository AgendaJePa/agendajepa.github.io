import { db,BUCKET,familyId } from './api.js?v=0.4.0';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function pathFor(goal){
 if(!uuid.test(goal.id)||!uuid.test(goal.family_id)||goal.family_id!==familyId)throw Error('Sonho indisponível.');
 return 'dreams/'+goal.family_id+'/'+goal.id+'.jpg';
}
function checked(r){if(r.error)throw Error(r.error.message);return r.data}
export async function compressDreamPhoto(file){
 if(!file.type.startsWith('image/'))throw Error('Selecione uma imagem JPG, PNG ou WebP.');
 if(file.size>25*1024*1024)throw Error('Selecione uma imagem de até 25 MB.');
 const source=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Não consegui abrir essa imagem. Use JPG, PNG ou WebP.'));img.src=source});
  const canvas=document.createElement('canvas'),longest=Math.max(img.naturalWidth,img.naturalHeight);
  for(const max of [1600,1280,960,720]){
   const scale=Math.min(1,max/longest);canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.78));
   if(blob&&blob.size<=1000000)return blob;
  }
  throw Error('Não foi possível reduzir a imagem para 1 MB.');
 }finally{URL.revokeObjectURL(source)}
}
async function setMarker(goal,value){
 // Escreve somente o marcador da foto. Não sobrescreve edições de título/privacidade.
 const rows=checked(await db.from('goals').update({dream_photo_at:value}).eq('id',goal.id).eq('family_id',familyId).is('deleted_at',null).select('id'));
 if(!rows?.length)throw Error('Não foi possível atualizar a referência da foto.');
}
export async function uploadDreamPhoto(goal,blob){
 checked(await db.storage.from(BUCKET).upload(pathFor(goal),blob,{contentType:'image/jpeg',upsert:true,cacheControl:'0'}));
 await setMarker(goal,new Date().toISOString());
}
export async function downloadDreamPhoto(goal){
 // Download autenticado, nunca um endereço público ou assinado.
 return checked(await db.storage.from(BUCKET).download(pathFor(goal)));
}
export async function removeDreamPhoto(goal,{mark=true}={}){
 // Enquanto o sonho está ativo, a política permite remover a imagem.
 checked(await db.storage.from(BUCKET).remove([pathFor(goal)]));
 if(mark)await setMarker(goal,null);
}
