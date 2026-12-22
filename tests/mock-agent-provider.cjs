/* Synthetic local smoke only: fail closed rather than making API calls. */
if(process.env.AHOC_TEST_ONLY_CONFIRM!=='LOCAL_EPHEMERAL_FIXTURES'||process.env.OPENAI_API_KEY!=='local-mock-not-a-key')throw Error('Mock provider must be used only with disposable fixtures');
const real=global.fetch; const patch='--- a/src/app/staff-design.css\n+++ b/src/app/staff-design.css\n@@ -1,4 +1,4 @@\n :root {\n-  --ahoc-hero-card-padding-mobile: 32px;\n+  --ahoc-hero-card-padding-mobile: 24px;\n   --ahoc-hero-card-padding-desktop: 32px;\n   --ahoc-hero-card-width: 440px;\n';
global.fetch=async function(input,init){const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;if(!url.startsWith('https://api.openai.com/'))return real(input,init); const path=new URL(url).pathname, payload=init?.body?JSON.parse(init.body):{};const j=(data)=>Response.json(data);
 if(path==='/v1/responses'){
  const req=payload.input.split('\nCurrent request: ').at(-1);let value;
  if(req.includes('FIRST CHAT TEST HEADLINE'))value='FIRST CHAT TEST HEADLINE';else if(req.includes('SECOND CHAT TEST HEADLINE'))value='SECOND CHAT TEST HEADLINE';
  return j({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({reply:value?'I prepared the requested headline.':'This is advice only.',draft:null,settings:null,textEdit:value?{key:'home.featured.emptyTitle',locale:'en',value}:null})}]}],usage:{input_tokens:120,output_tokens:80}});
 }
 if(path==='/v1/agents/sessions'&&init?.method==='POST')return j({id:'sess_chat_mock',spend_control:{limit:25}});
 if(path==='/v1/agents/sessions/sess_chat_mock'&&init?.method==='DELETE')return j({});
 if(path==='/v1/agents/sessions/sess_chat_mock')return j({status:'completed',spend_control:{consumed:1}});
 if(path.endsWith('/turns'))return j({data:[{id:'turn_mock',status:'completed'}]});
 if(path.endsWith('/items'))return j({data:[{type:'message',role:'assistant',content:[{type:'output_text',text:'I prepared mobile hero padding of 24px.'}]}]});
 if(path.endsWith('/artifacts'))return j({data:[{id:'art_mock',path:'/workspace/outputs/ahoc-proposed.patch',turn_id:'turn_mock'}]});
 if(path.endsWith('/content'))return new Response(patch);
 return j({error:{code:'unexpected_mock_request'}},{status:400});
}
