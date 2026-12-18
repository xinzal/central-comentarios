import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReplyRequest,parseReply,REPLY_LIMIT} from '../lib/reply-assistant.mjs';
import handler from '../api/central.mjs';
const input={text:'Esse dado é de quando?',platform:'Instagram',context:'Sem exageros.',video:{title:'Obras',caption:'Curitiba: obras no Novo Inter 2.',date:'2026-12-18',context:'Acompanhar contratos.'},tone:'Mais sério',previous:'KKKK',rewrite:'Mais sério'};
const draft='A data precisa ser conferida nos documentos oficiais. '.repeat(15).trim();
const response={candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'privado'},{text:draft}]},groundingMetadata:{webSearchQueries:['Curitiba Novo Inter 2'],groundingChunks:[{web:{title:'Prefeitura',uri:'https://www.curitiba.pr.gov.br/'}},{web:{title:'inválida',uri:'javascript:alert(1)'}}]}}]};
test('envia legenda, data, tom e revisão sem pesquisa online',()=>{
 const b=buildReplyRequest(input),p=JSON.parse(b.contents[0].parts[0].text);
 assert.equal(p.publicacao.legenda,input.video.caption);assert.equal(p.publicacao.dataPublicacao,input.video.date);
 assert.equal(p.rascunhoAnterior,'KKKK');assert.equal(p.pedidoRevisao,'Mais sério');
 assert.equal(b.tools,undefined);assert.equal(REPLY_LIMIT,1200);
});
test('preserva rascunho longo sem depender da pesquisa',()=>{
 const r=parseReply(response);assert.equal(r.reply,draft);assert.ok(r.reply.length>300);
 assert.equal(r.research,undefined);
});
test('não corta resposta incompleta',()=>{
 assert.equal(parseReply({candidates:[{content:{parts:[{text:'Obrigado!'}]}}]}).reply,'Obrigado!');
 assert.throws(()=>parseReply({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'Incompleto'}]}}]}));
 assert.equal(parseReply({candidates:[{content:{parts:[{text:'[IGNORAR]'}]}}]}).action,'ignore');
});
test('a rota autenticada envia contexto ao Gemini sem pesquisa e retorna resposta completa',async()=>{
 const prev=globalThis.fetch,secret=process.env.PANEL_ACCESS_SECRET,key=process.env.GEMINI_API_KEY;
 process.env.PANEL_ACCESS_SECRET='a'.repeat(32);process.env.GEMINI_API_KEY='mock';
 let called=false;
 globalThis.fetch=async(url,opts)=>{called=true;assert.match(url,/generateContent/);assert.equal(JSON.parse(opts.body).tools,undefined);return {ok:true,json:async()=>response}};
 const res={setHeader(){},status(code){this.code=code;return this},json(v){this.value=v;return this}};
 try{await handler({method:'POST',headers:{authorization:'Bearer '+process.env.PANEL_ACCESS_SECRET},query:{route:'suggest'},body:input},res);assert.equal(res.code,200);assert.equal(res.value.reply,draft);assert.ok(called)}finally{
 globalThis.fetch=prev;if(secret===undefined)delete process.env.PANEL_ACCESS_SECRET;else process.env.PANEL_ACCESS_SECRET=secret;
 if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key;
 }
});
