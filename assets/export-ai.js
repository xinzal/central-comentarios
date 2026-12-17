/* FALAI Analytics — exportação completa para análise externa. Somente leitura. */
(function(root){
'use strict';
const networks=['tiktok','instagram'], fields=['views','likes','comments','shares','reach','saves','watch','retention','duration'];
const profileFields=['followers','following','total_posts','total_likes'];
const datasets=['posts','metrics','accounts','accountMetrics'];
const array=x=>Array.isArray(x)?x:[], object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const text=(x,n=2500)=>typeof x==='string'?x.slice(0,n).replace(/(?:sb_secret_|IGAA|EAA|AIza)[A-Za-z0-9_-]{16,}/g,'[redigido]'):null;
const validDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const iso=x=>validDate(x)?new Date(x).toISOString():null;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null;
const dayOf=x=>day(x)|| (validDate(x)?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(x)).filter(p=>p.type!=='literal').map(p=>p.value).join('-'):null);
const platform=x=>networks.includes(x)?x:null;
const id=x=>typeof x==='string'&&/^\d{5,30}$/.test(x)?x:null;
const accountId=x=>typeof x==='string'&&x.length<=200?text(x,200):null;
const identity=(x,p)=>{const v=String(x??''),ig=v.startsWith('ig:'),i=id(ig?v.slice(3):v);return i?{platform:platform(p)||(ig?'instagram':'tiktok'),post_id:i}:null};
const key=x=>x.platform+'|'+x.post_id;
const publicLink=x=>{try{const u=new URL(x);if(u.protocol!=='https:'||!/(^|\.)(instagram\.com|tiktok\.com)$/.test(u.hostname)||u.username||u.password)return null;return u.origin+u.pathname}catch{return null}};
function metrics(x,keys=fields){const r={};for(const k of keys){const v=x?.[k]??(k==='saves'?x?.saved:undefined);if(positive(v))r[k]=v}return r}
function postRow(x,p){if(!p)return null;return {...p,account_id:accountId(x.account_id),caption:text(x.caption||x.title),url:publicLink(x.post_url||x.permalink),published_at:iso(x.published_at||x.publishedAt),media_type:text(x.media_type||x.mediaType,100),duration_seconds:positive(x.metrics?.duration)?x.metrics.duration:null}}
const engagement=m=>['views','likes','comments','shares'].every(k=>positive(m?.[k]))&&m.views>0?100*(m.likes+m.comments+m.shares)/m.views:null;
const csvCell=x=>{if(x==null)return '';if(typeof x==='number')return String(x);let s=typeof x==='object'?JSON.stringify(x):String(x);if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
function build(local,cloud,coverage,cutoff){
 const posts=new Map(),obs=new Map(),localDaily=[],localCurrent=[],accountObs=new Map(),profileDaily=[],profileCurrent=[],profiles=new Map(),community=new Map();
 const addPost=(r,origin)=>{if(!r)return;const k=key(r),old=posts.get(k)||{};posts.set(k,{...old,...Object.fromEntries(Object.entries(r).filter(([,v])=>v!==null&&v!=='')),sources:[...new Set([...(old.sources||[]),origin])]})};
 const addStub=p=>{if(!posts.has(key(p)))addPost(p,'historico')};
 const addObs=(p,at,values,verified,origin)=>{at=iso(at);if(!p||!at||Date.parse(at)>Date.parse(cutoff)||!Object.keys(values).length)return;
  addStub(p);const k=key(p)+'|'+at,old=obs.get(k)||{...p,collected_at:at,metrics:{},verified_fields:[],sources:[],conflicts:[]};
  for(const [name,v] of Object.entries(values)){
   if(Object.hasOwn(old.metrics,name)&&old.metrics[name]!==v)old.conflicts.push({metric:name,existing:old.metrics[name],alternative:v,source:origin});
   // A verified value takes precedence over an unverified one; cloud wins ties.
   if(!Object.hasOwn(old.metrics,name)||(!old.verified_fields.includes(name)&&verified.includes(name))||origin==='cloud'&&(verified.includes(name)||!old.verified_fields.includes(name)))old.metrics[name]=v;
  }
  old.verified_fields=[...new Set([...old.verified_fields,...verified.filter(k=>Object.hasOwn(values,k))])];
  old.sources=[...new Set([...old.sources,origin])];obs.set(k,old);
 };
 for(const v of Object.values(object(local.videos))){const p=identity(v?.id,v?.platform);if(!p)continue;addPost(postRow(v,p),'browser');const m=metrics(v.metrics);if(Object.keys(m).length)localCurrent.push({...p,cached_at:iso(v.metricsAt),metrics:m,engagement_pct:engagement(m),completion_pct:positive(m.retention)&&m.retention<=1?100*m.retention:null,views_observed_at:iso(v.viewAt),insights_observed_at:iso(v.insightsAt)})}
 for(const r of array(cloud.posts)){const p=identity(r.post_id,r.platform);if(p&&platform(r.platform))addPost(postRow(r,p),'cloud')}
 for(const [label,h] of [['browser_verified_daily',local.verifiedDaily],['browser_first_daily',local.firstDaily]])for(const [i,days] of Object.entries(object(h)))for(const row of Object.values(object(days)))for(const [k,v] of Object.entries(object(row))){const name=k==='saved'?'saves':k;if(fields.includes(name)&&positive(v?.v))addObs(identity(i),v.at,{[name]:v.v},[name],label)}
 for(const [i,row] of Object.entries(object(local.live)))for(const [k,series] of Object.entries(object(row?.series)))for(const pt of array(series)){const name=k==='saved'?'saves':k;if(fields.includes(name)&&Array.isArray(pt)&&positive(pt[0])&&positive(pt[1])){const t=new Date(pt[0]);if(Number.isFinite(+t))addObs(identity(i),t.toISOString(),{[name]:pt[1]},[name],'browser_live')}}
 for(const r of Object.values(object(local.queue))){const p=identity(r?.post_id,r?.platform),m=metrics(r);if(p)addObs(p,r.collected_at,m,Object.keys(m),'browser_pending_sync')}
 for(const [i,series] of Object.entries(object(local.intraday)))for(const r of array(series)){const p=identity(i);if(p&&positive(r?.views))addObs(p,r.at,{views:r.views},[],'browser_legacy_intraday')}
 for(const r of array(cloud.metrics)){const p=identity(r.post_id,r.platform);if(!p||!platform(r.platform))continue;const m=metrics(r),verified=array(r.verified_fields).map(k=>k==='saved'?'saves':k);addObs(p,r.collected_at,m,verified,'cloud');const row=obs.get(key(p)+'|'+iso(r.collected_at));if(row&&['local_verified','autosync'].includes(r.source))row.cloud_source=r.source;}
 for(const [i,series] of Object.entries(object(local.snapshots))){const p=identity(i);if(!p)continue;addStub(p);for(const r of array(series)){const m=metrics(r);if(day(r?.date)&&Object.keys(m).length)localDaily.push({...p,date:r.date,metrics:m,engagement_pct:engagement(m),completion_pct:positive(m.retention)&&m.retention<=1?m.retention*100:null})}}
 const addAccount=(r,origin)=>{const p=platform(r?.platform),i=accountId(r?.account_id),at=iso(r?.collected_at),m=metrics(r,profileFields);if(!p||!at||Date.parse(at)>Date.parse(cutoff)||!Object.keys(m).length)return;const k=p+'|'+(i||'')+'|'+at,old=accountObs.get(k)||{platform:p,account_id:i,collected_at:at,metrics:{},sources:[]};accountObs.set(k,{...old,metrics:{...old.metrics,...m},sources:[...new Set([...old.sources,origin])]})};
 for(const r of array(local.accountSamples))addAccount(r,'browser');
 for(const r of array(cloud.accountMetrics))addAccount(r,'cloud');
 for(const r of array(cloud.accounts)){const p=platform(r?.platform),i=accountId(r?.account_id);if(p&&i)profiles.set(p+'|'+i,{platform:p,account_id:i,username:text(r.username,200),display_name:text(r.display_name,200)})}
 for(const [p,r,h] of [['tiktok',object(local.account),local.accountHistory],['instagram',object(local.igAccount),local.igHistory]]){
  const m=metrics({followers:r.followers??r.followers_count,total_likes:r.likes,total_posts:r.media_count,following:r.following},profileFields);
  if(Object.keys(m).length)profileCurrent.push({platform:p,account_id:accountId(r.id),name:text(r.name||r.username,200),cached_at:iso(r.at),metrics:m});
  for(const x of array(h))if(day(x?.date)&&positive(x.followers))profileDaily.push({platform:p,date:x.date,followers:x.followers});
 }
 // Imported community observations are a local sample, not a count of all platform comments.
 for(const x of array(local.comments)){
  const p=platform(x?.source);if(!p)continue;const i=identity(x.videoId,p),d=dayOf(x.date),category=text(x.analyticsCategory,100)||'Outros',k=[p,i?.post_id??'',d??'',category].join('|');
  const r=community.get(k)||{platform:p,post_id:i?.post_id??null,date:d,category,imported:0,answered_confirmed:0,pending:0,archived:0,response_samples_hours:[]};r.imported++;
  if(x.status==='done'&&x.ownerConfirmed===true){r.answered_confirmed++;if(validDate(x.completedAt)&&validDate(x.date)&&Date.parse(x.completedAt)>=Date.parse(x.date))r.response_samples_hours.push((Date.parse(x.completedAt)-Date.parse(x.date))/3600000)}
  if(!['done','ignored'].includes(x.status))r.pending++;if(x.status==='ignored')r.archived++;community.set(k,r);
 }
 const communityRows=[...community.values()].map(r=>{const sorted=r.response_samples_hours.sort((a,b)=>a-b),n=sorted.length;return {...r,response_rate_pct:100*r.answered_confirmed/r.imported,median_response_hours:n?(sorted[(n-1)>>1]+sorted[n>>1])/2:null}});
 const currentMap=new Map(localCurrent.map(r=>[key(r),r]));
 const latestRows=[...posts.values()].map(p=>{const curr=currentMap.get(key(p));return {...p,current_browser_metrics:curr?.metrics||null,current_browser_cached_at:curr?.cached_at||null}});
 const observations=[...obs.values()].sort((a,b)=>a.collected_at.localeCompare(b.collected_at)||key(a).localeCompare(key(b)));
 const accountObservations=[...accountObs.values()].sort((a,b)=>a.collected_at.localeCompare(b.collected_at));
 const latestVerified=new Map(),dailyChanges=new Map(),first24=new Map();
 function delta(map,k,base,metric,value,at){
  const row=map.get(k)||{...base,metrics:{}},m=row.metrics[metric]||{first:value,last:value,first_at:at,last_at:at,observations:0,delta:null};
  // Observations are ordered by actual collection timestamp, not publication date.
  m.last=value;m.last_at=at;m.observations++;m.delta=m.observations>=2?m.last-m.first:null;row.metrics[metric]=m;map.set(k,row);
 }
 for(const r of observations){const k=key(r),latest=latestVerified.get(k)||{},pub=posts.get(k)?.published_at,dt=dayOf(r.collected_at);
  for(const f of r.verified_fields){const v=r.metrics[f];if(!positive(v))continue;
   latest[f]={value:v,collected_at:r.collected_at};
   delta(dailyChanges,k+'|'+dt,{platform:r.platform,post_id:r.post_id,date:dt},f,v,r.collected_at);
   if(pub&&Date.parse(r.collected_at)>=Date.parse(pub)&&Date.parse(r.collected_at)-Date.parse(pub)<=86400000)delta(first24,k,{platform:r.platform,post_id:r.post_id,published_at:pub},f,v,r.collected_at);
  }
  latestVerified.set(k,latest);
 }
 for(const p of latestRows){p.latest_verified_metrics=latestVerified.get(key(p))||{};p.latest_verified_engagement_pct=engagement(Object.fromEntries(Object.entries(p.latest_verified_metrics).map(([k,v])=>[k,v.value])));}

 const summary=networks.map(p=>{const pp=latestRows.filter(x=>x.platform===p),last=new Map();
  for(const r of observations){if(r.platform!==p)continue;const record=last.get(r.post_id)||{};for(const k of r.verified_fields)if(positive(r.metrics[k]))record[k]={value:r.metrics[k],collected_at:r.collected_at};last.set(r.post_id,record);}
  const totals={};for(const k of fields.slice(0,6)){let sum=0,n=0;for(const r of last.values())if(r[k]){sum+=r[k].value;n++}totals[k]={value:n?sum:null,posts_with_verified_data:n}}
  const complete=[...last.values()].filter(r=>['likes','comments','shares','views'].every(k=>r[k])&&r.views.value>0);
  const c=communityRows.filter(r=>r.platform===p);return {platform:p,posts:pp.length,observations:observations.filter(x=>x.platform===p).length,totals_latest_verified:totals,mean_engagement_pct:complete.length?complete.reduce((s,r)=>s+100*(r.likes.value+r.comments.value+r.shares.value)/r.views.value,0)/complete.length:null,engagement_eligible_posts:complete.length,imported_comments:c.reduce((s,r)=>s+r.imported,0),confirmed_replies:c.reduce((s,r)=>s+r.answered_confirmed,0)};
 });
 const goals=Object.entries(object(local.targets)).filter(([k,v])=>positive(v)&&k.length<150).map(([k,v])=>({target:text(k,150),value:v}));
 const tags=Object.entries(object(local.tags)).map(([i,t])=>{const p=identity(i);return p?{...p,topic:text(t?.topic,80),format:text(t?.format,80),hook:text(t?.hook,80)}:null}).filter(Boolean);
 const pairs=array(local.pairs).map(x=>({tiktok:identity(x?.tt,'tiktok')?.post_id,instagram:identity(x?.ig,'instagram')?.post_id})).filter(x=>x.tiktok&&x.instagram);
 const radar=array(local.radar).map(r=>({name:text(r?.name,200),platform:text(r?.net||r?.platform,40),format:text(r?.format,100),date:day(r?.date),views:positive(r?.views)?r.views:null,likes:positive(r?.likes)?r.likes:null,url:publicLink(r?.url)}));
 const planner=array(local.plans).filter(r=>day(r?.date)).map(r=>({title:text(r.title,200),date:r.date,time:text(r.time,30)}));
 const report={format:'falai-analytics-ai-v1',generated_at:new Date().toISOString(),observation_cutoff:cutoff,timezone:'America/Sao_Paulo',scope:'Both social networks; all locally available and all retrieved cloud history. No dashboard filters.',coverage,methodology:[
  'As métricas de publicações são contagens acumuladas observadas; não somar várias coletas do mesmo post como se fossem ganhos.',
  'Campos ausentes/null representam não disponível, não zero. verified_fields indica métricas confirmadas na respectiva coleta. Conflitos de origem ficam explícitos.',
  'Totais do resumo usam a última observação verificada por campo e post; os campos podem ter horários diferentes. Alcance somado não é audiência única.',
  'Engajamento por views = 100 × (likes + comments + shares) / views; a média tem cobertura apenas de posts com as quatro métricas.',
  'watch e duration em segundos; retention é fração de 0 a 1 quando disponível. Históricos legados de data diária e cache atual podem combinar coletas e não têm horário verificável para cada campo.',
  'Ganhos diários e das primeiras 24h no arquivo comparam primeira e última observação verificada do intervalo; delta nulo indica menos de duas observações. Não interpolam dados ausentes. Datas da publicação e da coleta são distintas.',
  'Comunidade é amostra local de comentários importados, agregada por rede/post/data/categoria; não contém textos, usuários ou identificadores de comentários.',
  'O histórico só inclui o que já foi coletado e armazenado. Metadados são lidos durante a exportação; não é uma transação de snapshot do Supabase.'
 ],summary,posts:latestRows,post_observations:observations,daily_changes_same_day:[...dailyChanges.values()],first_24h_changes:[...first24.values()],browser_latest_post_cache:localCurrent,browser_daily_post_snapshots:localDaily,accounts:[...profiles.values()],account_observations:accountObservations,browser_latest_account_cache:profileCurrent,browser_daily_followers:profileDaily,community_by_post_day_category:communityRows,content_tags:tags,comparison_pairs:pairs,targets:goals,weekly_targets:metrics(local.weeklyGoals,['posts','rate']),manual_radar:radar,planner};
 report.counts={posts:report.posts.length,post_observations:observations.length,account_observations:accountObservations.length,browser_daily_snapshots:localDaily.length,imported_comments:communityRows.reduce((s,r)=>s+r.imported,0)};
 return report;
}
function csv(report){
 const rows=[['dataset','platform','post_id','account_id','published_at','collected_at_or_date','caption',...fields,...profileFields,'engagement_pct','verified_fields','sources','details_json']];
 for(const [type,records] of Object.entries(report)){
  if(!Array.isArray(records))continue;
  for(const r of records){const m=r?.metrics||r?.current_browser_metrics||r;
   rows.push([type,r?.platform,r?.post_id,r?.account_id,r?.published_at,r?.collected_at||r?.date||r?.cached_at||r?.current_browser_cached_at,r?.caption,...fields.map(k=>positive(m?.[k])?m[k]:null),...profileFields.map(k=>positive(m?.[k])?m[k]:null),r?.engagement_pct,r?.verified_fields,r?.sources,r]);
  }
 }
 rows.push(['export_metadata',...Array(rows[0].length-2).fill(null),{format:report.format,generated_at:report.generated_at,observation_cutoff:report.observation_cutoff,timezone:report.timezone,scope:report.scope,coverage:report.coverage,counts:report.counts,weekly_targets:report.weekly_targets}]);
 return '\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
}
async function fetchAll(request,cutoff,progress=()=>{},signal){
 const cloud={},coverage={cloud_requested:true,datasets:{},complete:true};
 for(const dataset of datasets){
  let offset=0,warning=null;cloud[dataset]=[];
  try{
   while(true){if(signal?.aborted)throw Error('Cancelado');const r=await request({action:'exportAnalytics',dataset,offset,cutoff},signal);
    if(r.dataset!==dataset||!Array.isArray(r.rows)||r.next!==null&&(!Number.isSafeInteger(r.next)||r.next!==offset+r.rows.length||!r.rows.length))throw Error('Resposta ou paginação inválida.');
    if(r.warning)warning=text(r.warning,200);cloud[dataset].push(...r.rows);progress(dataset,cloud[dataset].length);if(r.next===null)break;offset=r.next;
   }
   coverage.datasets[dataset]={status:warning?'complete_with_warnings':'complete',rows:cloud[dataset].length,...(warning?{error:warning}:{})};if(warning)coverage.complete=false;
  }catch(e){if(signal?.aborted)throw e;coverage.complete=false;coverage.datasets[dataset]={status:'partial_or_unavailable',rows:cloud[dataset].length,error:text(e.message,200)||'Falha na consulta'};}
 }
 return {cloud,coverage};
}
const Core={build,csv,fetchAll,datasets};
if(typeof module==='object'&&module.exports){module.exports=Core;return;}
root.FalaiExportCore=Core;
let dialog=null,controller=null,prepared=null,format='json';
function capture(){
 const get=(key,def)=>read(key,def);
 return {videos:videoMeta,verifiedDaily:get('falai9-verifiedDaily',{}),firstDaily:get('falai13-firstDaily',{}),live:get('falai12-live',{}),intraday:get('falai9-intraday',{}),queue:get('falai13-cloud-queue',{}),snapshots,account:accountMetrics,igAccount,accountHistory,igHistory,accountSamples:get('falai14-accounts',[]),comments:items.map(x=>({source:x.source,videoId:x.videoId,date:x.date,status:x.status,ownerConfirmed:x.ownerConfirmed,completedAt:x.completedAt,analyticsCategory:(()=>{try{return category(x)}catch{return 'Outros'}})()})),targets:get('falai9-targets',{}),tags:get('falai9-tags',{}),pairs:get('falai7-pairs',[]),weeklyGoals:get('falai7-goals',{}),radar:get('falai9-radar',[]),plans};
}
async function request(body,signal){
 if(!access)throw Error('Sessão não conectada. Entre nas configurações.');
 const r=await fetch('/api/cloud',{method:'POST',headers:{'Content-Type':'application/json','X-Falai-Session':'1'},body:JSON.stringify(body),signal,credentials:'same-origin'});
 let d;try{d=await r.json()}catch{throw Error('Endpoint de nuvem indisponível. Confira o deploy.')}
 if(r.status===401){panelExpired();throw Error('Sessão encerrada. Conecte o painel novamente.')}
 if(!r.ok)throw Error(d.error||'Falha na exportação da nuvem.');
 return d;
}
const el=id=>dialog.querySelector('#'+id);
function showStatus(t){el('faiExportStatus').textContent=t}
function download(report){
 const ext=format,body=ext==='json'?JSON.stringify(report,null,2):csv(report),link=document.createElement('a'),u=URL.createObjectURL(new Blob([body],{type:ext==='json'?'application/json;charset=utf-8':'text/csv;charset=utf-8'}));
 link.href=u;link.download='FALAI-Analytics-'+(report.coverage.complete?'Completo':'Parcial')+'-'+dayOf(report.generated_at)+'.'+ext;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
 showStatus('Arquivo gerado. Anexe-o ao Muse AI ou a outra IA de sua preferência.');el('faiExportDownload').hidden=true;prepared=null;
}
function busy(value){el('faiExportRun').disabled=value;el('faiExportFormat').disabled=value;el('faiExportDownload').hidden=true;el('faiExportCancel').textContent=value?'Cancelar coleta':'Fechar'}
async function run(){
 if(controller)return;prepared=null;format=el('faiExportFormat').value;controller=new AbortController();const signal=controller.signal;busy(true);
 const cutoff=new Date().toISOString();
 try{
  // Capture the local data at the start, including entries not uploaded yet.
  const local=JSON.parse(JSON.stringify(capture()));
  let result;if(access)result=await fetchAll(request,cutoff,(name,n)=>showStatus(({posts:'Publicações',metrics:'Coletas de posts',accounts:'Perfis',accountMetrics:'Coletas de perfil'})[name]+' · '+n.toLocaleString('pt-BR')+' registros consultados…'),signal);
  else result={cloud:{},coverage:{cloud_requested:false,complete:false,datasets:{},error:'Sessão desconectada; histórico da nuvem não consultado.'}};
  if(signal.aborted)return;
  prepared=build(local,result.cloud,result.coverage,cutoff);const counts=prepared.counts;
  if(prepared.coverage.complete)download(prepared);
  else {const missing=Object.entries(prepared.coverage.datasets).filter(([,v])=>v.status!=='complete').map(([k,v])=>({posts:'Publicações',metrics:'Métricas',accounts:'Perfis',accountMetrics:'Histórico de perfil'})[k]+': '+(v.error||'indisponível'));showStatus('Exportação parcial: '+counts.posts+' posts e '+counts.post_observations+' coletas. '+(missing.join(' | ')||prepared.coverage.error||'Nuvem indisponível.')+' Você pode baixar o que foi obtido ou tentar novamente.');}
 }catch(e){if(!signal.aborted)showStatus('Não foi possível preparar o arquivo: '+(text(e.message,180)||'erro desconhecido'));}
 finally{controller=null;busy(false);if(prepared)el('faiExportDownload').hidden=false;}
}
function open(){
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='faiExportDialog';dialog.setAttribute('aria-labelledby','faiExportTitle');
  dialog.innerHTML='<div class="fai-export-top"><div><h2 id="faiExportTitle">Exportar Analytics para IA</h2><p>Instagram + TikTok · todas as datas disponíveis</p></div><button type="button" id="faiExportX" aria-label="Fechar">✕</button></div><p>Reúne publicações, métricas por coleta, seguidores, histórico local e nuvem, comunidade agregada, metas e tags. Os filtros do painel não limitam o arquivo.</p><label for="faiExportFormat">Formato</label><select id="faiExportFormat"><option value="json">JSON completo — recomendado para IAs</option><option value="csv">CSV completo — planilhas e IAs</option></select><p class="fai-export-note">Nenhum dado é enviado automaticamente à IA. Não inclui senhas, tokens ou comentários individuais. O arquivo contém legendas de publicações e métricas da sua conta.</p><p id="faiExportStatus" class="fai-export-status" role="status" aria-live="polite">Pronto para consultar o histórico completo.</p><div class="fai-export-actions"><button class="primary" id="faiExportRun" type="button">Buscar tudo e exportar</button><button id="faiExportDownload" type="button" hidden>Baixar arquivo parcial</button><button id="faiExportCancel" type="button">Fechar</button></div>';
  document.body.append(dialog);el('faiExportRun').onclick=run;el('faiExportDownload').onclick=()=>{if(prepared){format=el('faiExportFormat').value;download(prepared)}};
  const close=()=>{if(controller){controller.abort();showStatus('Coleta cancelada.');return;}dialog.close();};
  el('faiExportX').onclick=el('faiExportCancel').onclick=close;dialog.addEventListener('cancel',e=>{if(controller){e.preventDefault();close()}});
 }
 if(!dialog.open)dialog.showModal();
}
root.FalaiExport={open};
})(typeof window==='object'?window:globalThis);
