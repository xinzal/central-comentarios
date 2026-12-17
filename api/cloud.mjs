import {authenticatePanel} from '../lib/panel-session.mjs';
const fields=['views','likes','comments','shares','saves','reach'];
const platform=x=>['instagram','tiktok'].includes(x);
const id=x=>typeof x==='string'&&/^\d{5,30}$/.test(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&Date.parse(x)>=Date.UTC(2016,0,1)&&Date.parse(x)<=Date.now()+300000;
const str=(x,n)=>typeof x==='string'?x.slice(0,n):null;
const number=x=>Number.isSafeInteger(x)&&x>=0;
function reply(res,status,data){res.setHeader('Cache-Control','no-store');return res.status(status).json(data)}
export async function db(table,params={},opts={}){
 const base=process.env.SUPABASE_URL||'',key=process.env.SUPABASE_SECRET_KEY||'';
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(base)||!key.startsWith('sb_secret_'))throw Error('Variáveis Supabase ausentes ou inválidas.');
 const url=new URL('/rest/v1/'+table,base);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 const r=await fetch(url,{method:opts.method||'GET',headers:{apikey:key,'Content-Type':'application/json',...(opts.prefer?{Prefer:opts.prefer}:{})},...(opts.body?{body:JSON.stringify(opts.body)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Supabase HTTP '+r.status+' — confira a chave, tabelas e permissões.');
 const t=await r.text();return t?JSON.parse(t):null;
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{error:'Método não permitido'});
 const pass=process.env.PANEL_ACCESS_SECRET||'';
 if(pass.length<32||!authenticatePanel(req))return reply(res,401,{error:'Sessão encerrada ou senha incorreta. Entre novamente.'});
 try{
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  if(JSON.stringify(b).length>300000)return reply(res,413,{error:'Lote muito grande'});
  if(b.action==='status'){
   const settings=await db('falai_settings',{select:'key,value',key:'in.(autosync_enabled,sync_interval_minutes)'});
   const last=await db('falai_metrics',{select:'collected_at',order:'collected_at.desc',limit:1});
   const [tt,...recent]=await Promise.all([
    db('falai_settings',{select:'key,updated_at',key:'eq.tiktok_server_session',limit:1}),
    ...['instagram','tiktok'].map(p=>db('falai_sync_logs',{select:'platform,status,started_at,finished_at,posts_collected,metrics_saved,error_message',platform:'eq.'+p,order:'started_at.desc',limit:1}))
   ]);
   const logs=recent.flat().map(r=>({...r,error_message:str(r.error_message,300)}));
   return reply(res,200,{connected:true,last:last?.[0]?.collected_at||null,settings,logs,authorizations:{tiktok:{stored:!!tt?.length},instagram:{configured:!!(process.env.INSTAGRAM_ACCESS_TOKEN&&process.env.INSTAGRAM_USER_ID)}}});
  }
  if(b.action==='push'){
   if(!Array.isArray(b.posts)||!Array.isArray(b.metrics)||b.posts.length>100||b.metrics.length>100)return reply(res,400,{error:'Lote inválido'});
   const posts=b.posts.map(p=>{if(!platform(p.platform)||!id(p.post_id))throw Error('Publicação inválida.');return {platform:p.platform,post_id:p.post_id,caption:str(p.caption,2500),thumbnail_url:str(p.thumbnail_url,2000),post_url:str(p.post_url,2000),published_at:date(p.published_at)?new Date(p.published_at).toISOString():null,updated_at:new Date().toISOString()}});
   const metrics=b.metrics.map(m=>{if(!platform(m.platform)||!id(m.post_id)||!date(m.collected_at))throw Error('Coleta inválida.');const row={platform:m.platform,post_id:m.post_id,collected_at:new Date(m.collected_at).toISOString(),source:'local_verified',verified_fields:[]};for(const k of fields){row[k]=number(m[k])?m[k]:null;if(row[k]!==null)row.verified_fields.push(k==='saves'?'saved':k)}if(!row.verified_fields.length)throw Error('Coleta sem campos válidos.');return row});
   if(posts.length)await db('falai_posts',{on_conflict:'platform,post_id'},{method:'POST',prefer:'resolution=ignore-duplicates,return=minimal',body:posts});
   if(metrics.length)await db('falai_metrics',{on_conflict:'platform,post_id,collected_at'},{method:'POST',prefer:'resolution=ignore-duplicates,return=minimal',body:metrics});
   return reply(res,200,{ok:true,processed:metrics.length});
  }
  if(b.action==='exportAnalytics'){
   // Export is read-only, isolated from the dashboard's recent/date filters.
   // Only explicitly permitted analytics tables/columns are available.
   const datasets={
    posts:{table:'falai_posts',select:'platform,post_id,account_id,caption,post_url,published_at,media_type',fallback:'platform,post_id,caption,post_url,published_at',order:'platform.asc,post_id.asc'},
    metrics:{table:'falai_metrics',select:'platform,post_id,collected_at,views,likes,comments,shares,saves,reach,source,verified_fields',order:'collected_at.asc,platform.asc,post_id.asc',observations:true},
    accounts:{table:'falai_accounts',select:'platform,account_id,username,display_name',order:'platform.asc,account_id.asc'},
    accountMetrics:{table:'falai_account_metrics',select:'platform,account_id,collected_at,followers,following,total_posts,total_likes',fallback:'platform,account_id,collected_at,followers',order:'collected_at.asc,platform.asc,account_id.asc',observations:true}
   };
   const d=Object.hasOwn(datasets,b.dataset)?datasets[b.dataset]:null,offset=b.offset??0;
   if(!d||!Number.isSafeInteger(offset)||offset<0||offset>2147483000||!date(b.cutoff))return reply(res,400,{error:'Consulta de exportação inválida.'});
   const params={select:d.select,order:d.order,limit:250,offset,...(d.observations?{collected_at:'lte.'+new Date(b.cutoff).toISOString()}:{})};
   let rows,warning=null;
   try{rows=await db(d.table,params);}catch(e){
    if(!d.fallback||!String(e.message).includes('Supabase HTTP 400'))throw e;
    rows=await db(d.table,{...params,select:d.fallback});
    warning='Algumas colunas opcionais não estão disponíveis na tabela atual.';
   }
   if(!Array.isArray(rows))throw Error('Formato de exportação inválido na nuvem.');
   // Advance by actual rows, including when PostgREST applies a lower page size.
   // An empty page is the only end marker; there is no retention-window filter.
   return reply(res,200,{dataset:b.dataset,rows,next:rows.length?offset+rows.length:null,warning});
  }
  if(b.action==='samples'){
   // Read-only exact time window, existing tables. Maximum 2 days and 500 rows per request.
   const offset=b.offset??0,from=typeof b.from==='string'?Date.parse(b.from):NaN,to=typeof b.to==='string'?Date.parse(b.to):NaN;
   if(!Number.isSafeInteger(offset)||offset<0||offset>20000||!Number.isFinite(from)||!Number.isFinite(to)||from>to||to-from>2*86400000||from<Date.now()-191*86400000||to>Date.now()+300000)return reply(res,400,{error:'Janela de consulta inválida.'});
   if(b.platform!=null&&!platform(b.platform)||b.postId!=null&&(!id(b.postId)||!platform(b.platform)))return reply(res,400,{error:'Publicação ou rede inválida.'});
   const range='(collected_at.gte.'+new Date(from).toISOString()+',collected_at.lte.'+new Date(to).toISOString()+')';
   const filter={and:range,...(b.platform?{platform:'eq.'+b.platform}:{}),...(b.postId?{post_id:'eq.'+b.postId}:{})};
   const rows=await db('falai_metrics',{select:'platform,post_id,collected_at,views,likes,comments,shares,saves,reach,verified_fields',...filter,order:'collected_at.asc,platform.asc,post_id.asc',limit:500,offset});
   let accountRows=[],accountUnavailable=false;
   if(!b.postId&&offset===0)try{accountRows=await db('falai_account_metrics',{select:'platform,account_id,collected_at,followers',and:range,...(b.platform?{platform:'eq.'+b.platform}:{}),order:'collected_at.asc,platform.asc,account_id.asc',limit:1000});}catch{accountUnavailable=true;}
   return reply(res,200,{rows,next:rows.length===500&&offset<19500?offset+500:null,truncated:rows.length===500&&offset>=19500,accountRows,accountUnavailable});
  }
  if(b.action==='pull'){
   const offset=b.offset??0;if(!Number.isSafeInteger(offset)||offset<0||offset>500000)return reply(res,400,{error:'Página inválida'});
   const cutoff=b.recent===true?new Date(Date.now()-2*86400000).toISOString():new Date(Date.now()-190*86400000).toISOString();
   const rows=await db('falai_metrics',{select:'platform,post_id,collected_at,views,likes,comments,shares,saves,reach,verified_fields',collected_at:'gte.'+cutoff,order:'collected_at.asc,platform.asc,post_id.asc',limit:500,offset});
   const posts=offset===0?await db('falai_posts',{select:'platform,post_id,caption,thumbnail_url,post_url,published_at',limit:1000}):[];
   let accountRows=[],accountUnavailable=false;
   if(offset===0&&b.recent===true)try{accountRows=await db('falai_account_metrics',{select:'platform,account_id,collected_at,followers',collected_at:'gte.'+cutoff,order:'collected_at.asc,platform.asc,account_id.asc',limit:1000});}catch{accountUnavailable=true;}
   return reply(res,200,{rows,posts,next:rows.length===500?offset+500:null,accountRows,accountUnavailable});
  }
  return reply(res,400,{error:'Operação desconhecida'});
 }catch(e){return reply(res,502,{error:String(e.message||'Falha na integração').replace(/sb_secret_[\w-]+/g,'[OCULTO]').slice(0,180)})}
}
