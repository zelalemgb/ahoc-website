/** Fixed presentation contract. Untrusted CSS is never installed or executed.
 * Parse the canonical file to typed numbers and reconstruct only known declarations. */
import { createHash } from 'node:crypto';

export const DESIGN_SCHEMA='ahoc-design-v1';
export const DESIGN_PATH='src/app/staff-design.css';
export const TOKEN_RULES={
 'hero-card-padding-mobile':[32,16,40],
 'hero-card-padding-desktop':[32,20,56],
 'hero-card-width':[440,320,600],
 'hero-title-min':[38,30,44],
 'hero-title-max':[60,44,72],
 'section-space-min':[56,32,80],
 'section-space-max':[110,72,144],
 'section-title-min':[28,24,36],
 'section-title-max':[46,36,60],
 'section-heading-gap':[40,20,64],
 'spaces-grid-gap':[20,12,40],
 'events-grid-gap':[28,16,48],
 'header-padding-y':[16,12,24],
 'navigation-gap':[32,20,40],
 'page-space-min':[48,32,80],
 'page-space-max':[96,72,128],
} as const;
export type TokenKey=keyof typeof TOKEN_RULES;
export type DesignTokens=Record<TokenKey,number>;
export const TOKEN_KEYS=Object.keys(TOKEN_RULES) as TokenKey[];
export const DEFAULT_TOKENS=Object.fromEntries(TOKEN_KEYS.map(k=>[k,TOKEN_RULES[k][0]])) as DesignTokens;

export function validateTokens(input:unknown):DesignTokens {
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid design tokens.');
 const obj=input as Record<string,unknown>;
 if(Object.keys(obj).length!==TOKEN_KEYS.length||Object.keys(obj).some(k=>!Object.hasOwn(TOKEN_RULES,k)))throw new Error('Unknown or missing token.');
 const out={} as DesignTokens;
 for(const k of TOKEN_KEYS){
   const v=obj[k], [,min,max]=TOKEN_RULES[k];
   if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new Error('Out-of-range design value: '+k+'.');
   out[k]=v;
 }
 for(const [a,b] of [['hero-title-min','hero-title-max'],['section-space-min','section-space-max'],['section-title-min','section-title-max'],['page-space-min','page-space-max']] as const)
   if(out[a]>out[b])throw new Error('Responsive design minimum exceeds maximum.');
 return out;
}

export function canonicalCSS(input:unknown):string {
 const v=validateTokens(input);
 return ':root {\n'+TOKEN_KEYS.map(k=>'  --ahoc-'+k+': '+v[k]+'px;').join('\n')+'\n}\n';
}
export function parseCanonicalCSS(css:string):DesignTokens {
 const lines=css.split('\n');
 if(lines.length!==TOKEN_KEYS.length+3||lines[0]!==':root {'||lines[lines.length-2]!=='}'||lines.at(-1)!=='')throw new Error('The patch must retain the fixed stylesheet format.');
 const values={} as DesignTokens;
 for(const [i,k] of TOKEN_KEYS.entries()){
   const text=lines[i+1]??'', m=new RegExp('^  --ahoc-'+k+': ([0-9]{1,3})px;$').exec(text);
   if(!m)throw new Error('Only known numeric design values may change.');
   values[k]=Number(m[1]);
 }
 const result=validateTokens(values);
 if(canonicalCSS(result)!==css)throw new Error('Unexpected stylesheet format.');
 return result;
}
export function designDigest(input:unknown){
 return createHash('sha256').update(DESIGN_SCHEMA+'\n'+canonicalCSS(input),'utf8').digest('hex');
}
export function tokenChanges(before:DesignTokens,after:DesignTokens){
 return TOKEN_KEYS.filter(k=>before[k]!==after[k]).map(k=>({token:k,before:before[k],after:after[k]}));
}

/** Apply only one unified diff against the exact baseline, without invoking git/shell.
 * File creation/deletion, renames, arbitrary selectors, metadata, trailing files,
 * escapes, JavaScript, imports and URLs cannot pass the canonical parser. */
export function applyDesignDiff(baseline:DesignTokens,patch:string):DesignTokens {
 if(typeof patch!=='string'||patch.length>24000||/[\r\u0000]/.test(patch))throw new Error('Invalid or oversized stylesheet patch.');
 const lines=patch.split('\n');if(lines.at(-1)==='')lines.pop();
 let i=0;
 const exact='diff --git a/'+DESIGN_PATH+' b/'+DESIGN_PATH;
 if(lines[i]===exact){i++;if(/^index [a-f0-9]+\.\.[a-f0-9]+(?: 100644)?$/.test(lines[i]??''))i++;}
 if(lines[i++]!=='--- a/'+DESIGN_PATH||lines[i++]!=='+++ b/'+DESIGN_PATH)throw new Error('Direct release supports only the single design-token stylesheet.');
 const source=canonicalCSS(baseline).trimEnd().split('\n'), output:string[]=[];
 let pos=0,hunks=0;
 while(i<lines.length){
   const h=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: [^\r\n]*)?$/.exec(lines[i++]??'');
   if(!h)throw new Error('Unexpected file or invalid hunk.');
   const a=Number(h[1]), ac=h[2]===undefined?1:Number(h[2]), b=Number(h[3]), bc=h[4]===undefined?1:Number(h[4]);
   const oldStart=ac===0?a:a-1, newStart=bc===0?b:b-1;
   if(!Number.isSafeInteger(oldStart)||oldStart<pos||oldStart>source.length||ac>80||bc>80)throw new Error('Invalid patch offsets.');
   output.push(...source.slice(pos,oldStart));pos=oldStart;
   if(newStart!==output.length)throw new Error('Invalid new-file patch offset.');
   let removed=0,added=0;
   while(i<lines.length&&!lines[i]!.startsWith('@@ ')){
     const line=lines[i++]!, op=line.charAt(0), value=line.slice(1);
     if(op===' '||op==='-'){
       if(source[pos]!==value)throw new Error('Patch does not match the exact baseline.');
       pos++;removed++;
     }
     if(op===' '||op==='+'){output.push(value);added++;}
     if(op!==' '&&op!=='-'&&op!=='+')throw new Error('Unsupported patch instruction.');
     if(removed>ac||added>bc)throw new Error('Invalid patch length.');
   }
   if(removed!==ac||added!==bc)throw new Error('Invalid hunk count.');
   hunks++;
 }
 if(!hunks)throw new Error('No stylesheet changes found.');
 output.push(...source.slice(pos));
 const result=parseCanonicalCSS(output.join('\n')+'\n');
 if(!tokenChanges(baseline,result).length)throw new Error('No validated design change.');
 return result;
}


/** Validate a structured request against the exact published baseline. No code is evaluated. */
export function applyDesignValues(baseline:DesignTokens,changes:unknown):DesignTokens {
 if(!Array.isArray(changes)||changes.length===0||changes.length>TOKEN_KEYS.length)throw new Error('No supported design changes were proposed.');
 const next={...baseline},seen=new Set<string>();
 for(const item of changes){
  if(!item||typeof item!=='object'||typeof item.token!=='string'||!Object.hasOwn(TOKEN_RULES,item.token)||seen.has(item.token))throw new Error('The requested design includes an unsupported or repeated setting.');
  seen.add(item.token);next[item.token as TokenKey]=item.value;
 }
 const validated=validateTokens(next);
 if(!tokenChanges(baseline,validated).length)throw new Error('The requested settings already match the published design.');
 return validated;
}


/** Obvious requests for controls outside this release must not silently become a partial design. */
export function clearlyUnsupportedDesign(prompt:string):boolean {
 const affirmative=prompt.replace(/\b(?:do not change|don't change|keep|preserve|leave)\s+(?:the\s+)?(?:existing\s+|current\s+)?(?:custom\s+)?(?:palette|colou?rs?|two[- ]column layout)\s*(?:unchanged)?/gi,'');
 return /\b(two[- ]column(?:s| layout)?|custom palette|new palette|custom colou?rs?|background colou?r|change (?:the )?colou?r scheme)\b/i.test(affirmative);
}
