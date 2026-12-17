import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';

const name='__Host-falai_session', maxAge=30*24*60*60, sessionAge=24*60*60;
const hash=s=>createHash('sha256').update(String(s)).digest();
const safeEqual=(a,b)=>timingSafeEqual(hash(a),hash(b));
const secret=()=>process.env.PANEL_ACCESS_SECRET||'';
const signature=payload=>createHmac('sha256',secret()).update('falai-panel-session-v1:'+payload).digest('base64url');
const header=req=>String(req.headers.authorization||'');
const sameOrigin=req=>{
 const host=String(req.headers.host||'');
 return !!host&&req.headers.origin==='https://'+host&&req.headers['x-falai-session']==='1';
};
function readSession(req){
 if(!sameOrigin(req))return null;
 const val=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
 if(!/^v1\.\d{10,13}\.[01]\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(val))return null;
 const [ver,exp,remember,nonce,sig]=val.split('.'),payload=[ver,exp,remember,nonce].join('.');
 if(!safeEqual(sig,signature(payload)))return null;
 const expires=Number(exp);if(expires<=Date.now()||expires>Date.now()+maxAge*1000+60000)return null;
 return {persistent:remember==='1'};
}
export function authenticatePanel(req){
 if(secret().length<32)return null;
 if(header(req)){const match=header(req).match(/^Bearer (.+)$/);return match&&safeEqual(match[1],secret())?{password:true}:null;}
 const session=readSession(req);return session?{password:false,...session}:null;
}
function attach(res,value){const old=res.getHeader?.('Set-Cookie');res.setHeader('Set-Cookie',[...(Array.isArray(old)?old:old?[old]:[]),value]);}
export function issuePanelSession(req,res,auth,remember=true){
 if(!auth||!sameOrigin(req))return false;
 const persistent=auth.password?remember!==false:auth.persistent;
 const payload=['v1',Date.now()+(persistent?maxAge:sessionAge)*1000,persistent?'1':'0',randomBytes(16).toString('base64url')].join('.');
 attach(res,name+'='+payload+'.'+signature(payload)+'; Path=/; HttpOnly; Secure; SameSite=Strict'+(persistent?'; Max-Age='+maxAge:''));
 return persistent;
}
export function clearPanelSession(req,res){
 if(!sameOrigin(req))return false;
 attach(res,name+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
 return true;
}
