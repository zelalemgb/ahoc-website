import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_TOKENS,canonicalCSS,designDigest,applyDesignDiff,parseCanonicalCSS,validateTokens,tokenChanges} from '../src/agent/design-tokens.ts';

const before=canonicalCSS(DEFAULT_TOKENS);
const patch=(value:string,path='src/app/staff-design.css')=>`--- a/${path}\n+++ b/${path}\n@@ -1,4 +1,4 @@\n :root {\n-  --ahoc-hero-card-padding-mobile: 32px;\n+  --ahoc-hero-card-padding-mobile: ${value};\n   --ahoc-hero-card-padding-desktop: 32px;\n   --ahoc-hero-card-width: 440px;\n`;
test('source matches canonical initial design',()=>{
 assert.equal(readFileSync('src/app/staff-design.css','utf8'),before);
 assert.deepEqual(parseCanonicalCSS(before),DEFAULT_TOKENS);
});
test('applies exact single CSS token patch and changes digest',()=>{
 const candidate=applyDesignDiff(DEFAULT_TOKENS,patch('24px'));
 assert.equal(candidate['hero-card-padding-mobile'],24);
 assert.notEqual(designDigest(candidate),designDigest(DEFAULT_TOKENS));
 assert.deepEqual(tokenChanges(DEFAULT_TOKENS,candidate),[{token:'hero-card-padding-mobile',before:32,after:24}]);
 assert.equal(canonicalCSS(candidate).includes('--ahoc-hero-card-padding-mobile: 24px;'),true);
});
test('rejects cross-file access, traversal, arbitrary CSS and out-of-bounds values',()=>{
 for(const p of [patch('24px','src/auth.ts'),patch('24px','../../etc/passwd'),patch('url(https://evil.invalid/)'),patch('24px; } body { display:none'),patch('1px'),patch('99px'),patch('24px\r'),patch('032px'),patch('32px'),patch('24px')+'--- a/src/auth.ts\n+++ b/src/auth.ts\n@@ -1 +1 @@\n-x\n+y\n'])
   assert.throws(()=>applyDesignDiff(DEFAULT_TOKENS,p));
});
test('rejects stale baseline and forged hunks',()=>{
 const newer={...DEFAULT_TOKENS,'hero-card-padding-mobile':28};
 assert.throws(()=>applyDesignDiff(newer,patch('24px')));
 for(const p of [patch('24px').replace('@@ -1,4 +1,4 @@','@@ -2,4 +1,4 @@'),patch('24px').replace('@@ -1,4 +1,4 @@','@@ -1,4 +1,3 @@'),patch('24px').replace('   --ahoc-hero-card-width: 440px;','   --ahoc-hero-card-width: 441px;')])
   assert.throws(()=>applyDesignDiff(DEFAULT_TOKENS,p));
});
test('safe parser accepts Git diff header, rejects extraneous declarations',()=>{
 assert.equal(applyDesignDiff(DEFAULT_TOKENS,'diff --git a/src/app/staff-design.css b/src/app/staff-design.css\nindex 1111111..2222222 100644\n'+patch('24px'))['hero-card-padding-mobile'],24);
 assert.throws(()=>parseCanonicalCSS(before.replace(':root {',':root {\n  --evil: 1px;')));
 assert.throws(()=>validateTokens({...DEFAULT_TOKENS,'section-title-min':36,'section-title-max':35}));
});
const {applyDesignValues}=await import('../src/agent/design-tokens.ts');
assert.equal(applyDesignValues(DEFAULT_TOKENS,[{token:'hero-title-max',value:68},{token:'hero-card-padding-mobile',value:24}])['hero-title-max'],68);
assert.throws(()=>applyDesignValues(DEFAULT_TOKENS,[{token:'hero-card-padding-mobile',value:999}]));
assert.throws(()=>applyDesignValues(DEFAULT_TOKENS,[{token:'custom-color',value:10}]));
assert.throws(()=>applyDesignValues(DEFAULT_TOKENS,[{token:'hero-title-max',value:68},{token:'hero-title-max',value:69}]));
console.log('PASS structured multi-setting proposals, unknown setting, out-of-range and duplicate rejection');

const {clearlyUnsupportedDesign}=await import('../src/agent/design-tokens.ts');
assert(clearlyUnsupportedDesign('Change hero text and use a two-column layout and custom palette'));
assert(!clearlyUnsupportedDesign('Increase headline size but keep the existing palette unchanged'));
console.log('PASS explicit unsupported mixed requests refused before provider call');
