import assert from 'node:assert/strict';
import {resolveExactEdit,pageContext,type Grounding} from '../src/agent/grounding.ts';
const context:Grounding={page:pageContext('/en'),featuredEvent:null,settings:{},visibleText:[
 {key:'home.featured.emptyTitle',label:'Homepage hero headline',value:{en:'Coming soon',am:'በቅርቡ'},visible:true},
 {key:'home.featured.emptyBlurb',label:'Homepage hero description',value:{en:'Events will be listed here.'},visible:true},
 {key:'common.comingSoon',label:'Other page coming soon',value:{en:'Coming soon'},visible:true}
]};
const first=resolveExactEdit('Change the hero text to Stay tuned',context,[]);
assert.deepEqual(first?.textEdit,{key:'home.featured.emptyTitle',locale:'en',value:'Stay tuned'});
const clarification=resolveExactEdit('Coming soon',context,[{prompt:'Change the hero text to Stay tuned',reply:"I can't identify an existing hero text key. Please share the exact text key."}]);
assert.deepEqual(clarification?.textEdit,first!.textEdit);
assert.equal(resolveExactEdit('Coming soon',context,[]),null);
assert.equal(resolveExactEdit('What do you think of this? Advice only',context,[]),null);
assert.equal(resolveExactEdit('Change the hero text to Stay tuned and publish immediately',context,[]),null);
const active:Grounding={...context,featuredEvent:{title:'Real event'},visibleText:context.visibleText.map(r=>({...r,visible:r.key!== 'home.featured.emptyTitle'}))};
assert.equal(resolveExactEdit('Change the hero text to Stay tuned',active,[])?.textEdit,null);
assert.equal(resolveExactEdit('Change the hero text to Stay tuned',{...context,page:pageContext('/am')},[])?.textEdit?.locale,'am');
assert.equal(resolveExactEdit('Change the English hero title to Stay tuned',{...context,page:pageContext('/am')},[])?.textEdit?.locale,'en');
assert.equal(pageContext('/en/spaces').section,'spaces');
assert.equal(resolveExactEdit('Change the hero text to Stay tuned',{...context,page:pageContext('/coming-soon')},[])?.textEdit,null);
assert.equal(resolveExactEdit('Change the hero text to Stay tuned',{...context,page:pageContext('/en/about')},[])?.textEdit,null);
assert.equal(pageContext('https://untrusted.test/en').page,'/en');
console.log('PASS exact natural-language hero edit, legacy clarification, locale, advice, dynamic-event guard, safe page context');
