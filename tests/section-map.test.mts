import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentSections, matchesCopy, editorUrl } from '../src/cms/section-map.ts';
const leaf=(o:Record<string,unknown>,parent=''):string[]=>Object.entries(o).flatMap(([k,v])=>{
 const key=parent?parent+'.'+k:k;
 return typeof v==='string'?[key]:v&&typeof v==='object'?leaf(v as Record<string,unknown>,key):[];
});
const original=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8'));
const keys=leaf(original).filter(k=>k!=='search.count'&&!k.startsWith('home.spaces.items.')&&!k.startsWith('home.spaces.caption.')&&!k.startsWith('spaces.items.'));
for(const key of keys)assert.equal(contentSections.filter(s=>matchesCopy(s,key)).length,1,'Unmapped or duplicated key: '+key);
assert.equal(editorUrl('site-copy',17,'am'),'/cms/collections/site-copy/17?locale=am');
assert.equal(editorUrl('events','create','en'),'/cms/collections/events/create?locale=en');
assert.equal(editorUrl('website-settings',0,'am'),'/cms/globals/website-settings?locale=am');
assert.equal(new Set(contentSections.map(s=>s.id)).size,contentSections.length);
console.log('PASS all '+keys.length+' original site-text fields map to exactly one section; locale-specific native editor URLs and unique sections');
