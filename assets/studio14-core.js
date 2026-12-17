/* Studio 14 — pure analytics over verified observations. No invented baseline. */
(function(global){
'use strict';
const HOUR=3600000, DAY=24*HOUR;
const METRICS=['views','likes','comments','shares','reach','saved'];
const fmtDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
function dateKey(t){const parts=fmtDate.formatToParts(new Date(t));return ['year','month','day'].map(k=>parts.find(x=>x.type===k).value).join('-')}
const millis=x=>typeof x==='number'?x:typeof x==='string'?Date.parse(x):NaN;
const observed=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const goodDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
function shiftDate(d,n){const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
/* Modern Brazil (our observations are after 2016 but date range is limited to recent 190 days). Compute midnight via timezone, not browser's local zone. */
function midnight(d){if(!goodDate(d))return NaN;const approx=Date.parse(d+'T03:00:00Z');const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(approx));let hour=Number(parts.find(x=>x.type==='hour').value),minute=Number(parts.find(x=>x.type==='minute').value);if(dateKey(approx)<d){hour-=24}else if(dateKey(approx)>d){hour+=24}return approx-hour*HOUR-minute*60000;}
const idOf=r=>r.platform==='instagram'?'ig:'+r.post_id:r.post_id;
function indexedRaw(rows=[]){const by={};for(const r of rows||[]){if(!r||!['instagram','tiktok'].includes(r.platform)||typeof r.post_id!=='string'||!/^\d{5,30}$/.test(r.post_id)||!Array.isArray(r.verified_fields))continue;const t=millis(r.collected_at);if(!Number.isFinite(t))continue;const id=idOf(r),item=by[id]||(by[id]={});for(const k of METRICS){const v=r[k==='saved'?'saves':k];if(r.verified_fields.includes(k)&&observed(v))(item[k]||(item[k]=[])).push([t,v]);}}return by;}
function points(post,k,h={},bounds={}){
 const from=bounds.from??-Infinity,to=bounds.to??Date.now(),pub=millis(post.publishedAt);const map=new Map();
 const firstDay=Number.isFinite(from)?dateKey(from):'',lastDay=Number.isFinite(to)?dateKey(to):'';
 const add=(t,v)=>{if(Number.isFinite(t)&&observed(v)&&t>=from&&t<=to&&(!Number.isFinite(pub)||t>=pub))map.set(t,v)};
 // Raw local observations and the first/last verified per date. Last daily has priority over older duplicates.
 for(const x of Array.isArray(h.live?.[post.id]?.series?.[k])?h.live[post.id].series[k]:[])if(Array.isArray(x))add(millis(x[0]),x[1]);
 for(const source of [h.first,h.daily])for(const [d,row] of Object.entries(source?.[post.id]||{})){if(firstDay&&d<firstDay||lastDay&&d>lastDay)continue;const x=row?.[k],t=millis(x?.at);if(Number.isFinite(t)&&goodDate(d)&&dateKey(t)===d)add(t,x.v);}
 for(const x of Array.isArray(h.raw?.[post.id]?.[k])?h.raw[post.id][k]:[])if(Array.isArray(x))add(millis(x[0]),x[1]);
 return [...map.entries()].sort((a,b)=>a[0]-b[0]);
}
function delta(series){if(!series.length)return {gain:null,n:0,first:null,last:null};const a=series[0],b=series.at(-1);return {gain:series.length>=2?b[1]-a[1]:null,n:series.length,first:a[0],last:b[0],value:b[1],baseline:a[1]};}
function summarize(posts,h,from,to,metrics=METRICS){
 const totals=Object.fromEntries(metrics.map(k=>[k,{gain:null,coverage:0,observed:0,first:null,last:null}]));
 const rows=[];
 for(const p of posts){const values={};let any=false;for(const k of metrics){const r=delta(points(p,k,h,{from,to}));values[k]=r;if(r.n){any=true;totals[k].observed++;}if(r.gain!==null){const a=totals[k];a.gain=(a.gain??0)+r.gain;a.coverage++;a.first=a.first===null?r.first:Math.min(a.first,r.first);a.last=a.last===null?r.last:Math.max(a.last,r.last);}}if(any)rows.push({post:p,values});}
 return {totals,rows,eligible:posts.length,from,to};
}
// Reference mode: last verified observation on previous calendar day vs last on selected day.
function referenceSummary(posts,h,from,to,metrics=METRICS){
 const totals=Object.fromEntries(metrics.map(k=>[k,{gain:null,coverage:0,observed:0,first:null,last:null}]));
 const rows=[],prevFrom=midnight(shiftDate(dateKey(from),-1));
 for(const p of posts){const values={};let any=false;for(const k of metrics){
  const series=points(p,k,h,{from:prevFrom,to}),prior=series.filter(x=>x[0]<from).at(-1),within=series.filter(x=>x[0]>=from),last=within.at(-1);
  const r=prior&&last?delta([prior,last]):delta(last?[last]:[]);values[k]=r;
  if(last){any=true;totals[k].observed++;}if(r.gain!==null){const a=totals[k];a.gain=(a.gain??0)+r.gain;a.coverage++;a.first=a.first===null?r.first:Math.min(a.first,r.first);a.last=a.last===null?r.last:Math.max(a.last,r.last);}
 }if(any)rows.push({post:p,values});}return {totals,rows,eligible:posts.length,from,to,reference:true};
}
function timeline(posts,h,k,from,to){
 const changes=new Map();for(const p of posts){const series=points(p,k,h,{from,to});for(let i=1;i<series.length;i++){const t=series[i][0],v=series[i][1]-series[i-1][1];changes.set(t,(changes.get(t)||0)+v);}}
 let total=0;return [...changes].sort((a,b)=>a[0]-b[0]).map(([t,v])=>[t,total+=v]);
}
function calendar(posts,h,firstDay,lastDay,k='views',now=Date.now()){
 const map={},from=midnight(firstDay),to=Math.min(now,midnight(shiftDate(lastDay,1))-1);
 for(const p of posts){const per=new Map();for(const pair of points(p,k,h,{from,to})){const day=dateKey(pair[0]);if(!per.has(day))per.set(day,[]);per.get(day).push(pair);}for(const [d,series] of per){const v=delta(series),x=map[d]||(map[d]={gain:null,coverage:0,observed:0});x.observed++;if(v.gain!==null){x.gain=(x.gain??0)+v.gain;x.coverage++;}}}return map;
}
function first24(post,k,h,now=Date.now()){const pub=millis(post.publishedAt);if(!Number.isFinite(pub)||pub>now)return [];return points(post,k,h,{from:pub,to:Math.min(pub+DAY,now)}).map(([t,v])=>({t,hours:(t-pub)/HOUR,v}));}
function checkpoint(a,hour,tolerance=0.75){const found=a.filter(p=>p.hours<=hour&&p.hours>=hour-tolerance).at(-1);return found??null;}
const avgMedian=a=>{const ar=[...a].sort((a,b)=>a-b);return ar.length?(ar[Math.floor((ar.length-1)/2)]+ar[Math.floor(ar.length/2)])/2:null};
function momentum(posts,h,now=Date.now()){
 const rows=[];for(const p of posts){const a=points(p,'views',h,{from:now-DAY,to:now}),last=a.at(-1);if(!last||now-last[0]>6*HOUR)continue;
 // Prefer a previous point 15 minutes or more apart, bounded to 6 hours.
 const earlier=a.slice(0,-1).filter(x=>last[0]-x[0]>=15*60000&&last[0]-x[0]<=6*HOUR).at(-1);if(!earlier)continue;
 const dur=(last[0]-earlier[0])/HOUR,rate=(last[1]-earlier[1])/dur,prev=a.filter(x=>earlier[0]-x[0]>=15*60000&&earlier[0]-x[0]<=6*HOUR).at(-1),prevRate=prev?(earlier[1]-prev[1])/((earlier[0]-prev[0])/HOUR):null;
 const pub=millis(p.publishedAt),age=Number.isFinite(pub)?(last[0]-pub)/HOUR:null,group=age===null?'unknown':age<24?'0–24h':age<72?'24–72h':'72h+';
 rows.push({post:p,rate,prevRate,gain:last[1]-earlier[1],from:earlier[0],to:last[0],hours:dur,group,accelerating:prevRate!==null&&prevRate>0&&rate>=prevRate*1.5});}
 for(const r of rows){const peers=rows.filter(x=>x!==r&&x.post.platform===r.post.platform&&r.group!=='unknown'&&x.group===r.group&&x.rate>=0);r.peers=peers.length;r.peerMedian=avgMedian(peers.map(x=>x.rate));r.above=peers.length>=3&&r.peerMedian>0&&r.rate>=2*r.peerMedian;}
 return rows.sort((a,b)=>b.rate-a.rate);
}
function accountsGain(rows,from,to,platform='all'){
 const map=new Map();for(const r of Array.isArray(rows)?rows:[]){if(!r||!['tiktok','instagram'].includes(r.platform)||platform!=='all'&&r.platform!==platform||typeof r.account_id!=='string'||!observed(r.followers))continue;const t=millis(r.collected_at);if(!Number.isFinite(t)||t<from||t>to)continue;const id=r.platform+'|'+r.account_id,a=map.get(id)||new Map();a.set(t,r.followers);map.set(id,a);}
 const details=[...map].map(([id,a])=>({id,...delta([...a].sort((a,b)=>a[0]-b[0]))}));const computed=details.filter(x=>x.gain!==null);return {gain:computed.length?computed.reduce((s,x)=>s+x.gain,0):null,coverage:computed.length,observed:details.length,details};
}
const api={HOUR,DAY,METRICS,dateKey,shiftDate,midnight,goodDate,indexedRaw,points,delta,summarize,referenceSummary,timeline,calendar,first24,checkpoint,momentum,accountsGain};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.Falai14Core=api;
})(typeof window!=='undefined'?window:globalThis);
