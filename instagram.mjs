import {createHash,timingSafeEqual} from 'node:crypto';

// Best-effort per-instance request budget; not a distributed rate limiter.
let budgetStart=0,budgetCount=0;
function budgetAllowed(){const now=Date.now();if(now-budgetStart>=60000){budgetStart=now;budgetCount=0}return ++budgetCount<=180;}
const hash=s=>createHash('sha256').update(s).digest();
const id=s=>typeof s==='string'&&/^\d{5,30}$/.test(s);
const json=(res,n,v)=>{res.setHeader('Cache-Control','no-store');return res.status(n).json(v)};
const fault=(message,status=400,uncertain=false)=>Object.assign(new Error(message),{status,uncertain});
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Método não permitido'});
 const secret=process.env.PANEL_ACCESS_SECRET||'';
 if(secret.length<32)return json(res,503,{error:'Senha do painel não configurada.'});
 const auth=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!timingSafeEqual(hash(auth),hash(secret)))return json(res,401,{error:'Acesso não autorizado'});
 if(!budgetAllowed()){res.setHeader('Retry-After','60');return json(res,429,{error:'Limite temporário de requisições. Tente novamente em um minuto.'})}
 const token=process.env.INSTAGRAM_ACCESS_TOKEN||'',user=process.env.INSTAGRAM_USER_ID||'',version=process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
 if(!token||!id(user)||!/^v\d{1,2}\.\d$/.test(version))return json(res,503,{error:'Confira INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID e a versão Graph.'});
 const graph=async(path,params={},method='GET')=>{
  const u=new URL('https://graph.facebook.com/'+version+'/'+path);
  const opts={method,headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),redirect:'error'};
  if(method==='GET'){for(const [k,v] of Object.entries(params))if(v!=null)u.searchParams.set(k,String(v));}else{opts.body=new URLSearchParams(params);opts.headers['Content-Type']='application/x-www-form-urlencoded'}
  let r,d;try{r=await fetch(u,opts);d=await r.json()}catch{throw fault('Meta não confirmou a operação. Verifique a conexão.',502,method==='POST')}
  if(!r.ok||d.error){const e=d.error||{};let msg=String(e.message||'HTTP '+r.status).split(token).join('[OCULTO]').replace(/(?:EAA|IGAA)[A-Za-z0-9_-]+/g,'[OCULTO]').slice(0,350);throw fault('Meta '+(e.code||r.status)+': '+msg,502,method==='POST'&&r.status>=500)}
  return d;
 };
 const page=d=>({data:Array.isArray(d.data)?d.data:[],after:d.paging?.next?d.paging?.cursors?.after||null:null,more:!!d.paging?.next});
 try{
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  if(JSON.stringify(b).length>12000)return json(res,413,{error:'Requisição muito grande'});
  const cursor=typeof b.after==='string'&&b.after.length<4000?b.after:undefined;
  switch(b.action){
   case 'status': {const a=await graph(user,{fields:'id,username'});try{Object.assign(a,await graph(user,{fields:'followers_count,media_count'}))}catch{}return json(res,200,{connected:true,account:a});}
   case 'media': return json(res,200,page(await graph(user+'/media',{fields:'id,caption,media_type,media_product_type,thumbnail_url,media_url,permalink,timestamp,like_count,comments_count',limit:25,after:cursor})));
   case 'comments': case 'replies': {
    const target=b.action==='comments'?b.mediaId:b.commentId;if(!id(target))throw fault('Identificação inválida.');
    return json(res,200,page(await graph(target+'/'+b.action,{fields:'id,text,timestamp,username,from,like_count',limit:50,after:cursor})));
   }
   case 'insights': {
    if(!id(b.mediaId))throw fault('Identificação inválida.');
    const metrics={};const unavailable=[];
    // Individual queries avoid losing other metrics when a metric is unsupported for a media type.
    await Promise.all(['views','reach','shares','saved'].map(async metric=>{try{const d=await graph(b.mediaId+'/insights',{metric});const v=d.data?.find(x=>x.name===metric)?.values?.[0]?.value;if(typeof v==='number'&&Number.isFinite(v)&&v>=0)metrics[metric]=v;else unavailable.push(metric)}catch{unavailable.push(metric)}}));
    return json(res,200,{metrics,unavailable});
   }
   case 'reply': {
    if(b.confirmed!==true||!id(b.commentId))throw fault('Envio não autorizado ou ID inválido.');
    const message=typeof b.text==='string'?b.text.trim():'';if(!message||Array.from(message).length>150)throw fault('Escreva de 1 a 150 caracteres.');
    const d=await graph(b.commentId+'/replies',{message},'POST');if(!id(d.id))throw fault('Meta não confirmou o ID da resposta.',502,true);return json(res,200,{published:true,replyId:String(d.id)});
   }
   default:throw fault('Operação desconhecida.');
  }
 }catch(e){return json(res,e.status||500,{error:e.status?e.message:'Falha interna na integração Instagram.',uncertain:!!e.uncertain})}
}
