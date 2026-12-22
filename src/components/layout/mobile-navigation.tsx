'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {Link,usePathname} from '@/i18n/navigation';
import {useLocale} from 'next-intl';

type NavItem={key:string;href:string;label:string};
/** Same visible links as the desktop nav, in a keyboard-operable disclosure. */
export function MobileNavigation({items,menuLabel,closeLabel,searchLabel}:{items:NavItem[];menuLabel:string;closeLabel:string;searchLabel:string}){
 const [open,setOpen]=useState(false);
 const id=useId(),button=useRef<HTMLButtonElement>(null),wrap=useRef<HTMLDivElement>(null);
 const pathname=usePathname(),locale=useLocale();
 useEffect(()=>{setOpen(false)},[pathname,locale]);
 useEffect(()=>{
   if(!open)return;
   function key(e:KeyboardEvent){if(e.key==='Escape'){setOpen(false);button.current?.focus();}}
   function outside(e:PointerEvent){if(wrap.current&&!wrap.current.contains(e.target as Node))setOpen(false);}
   document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside);
   return()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside)};
 },[open]);
 return <div ref={wrap} className="lg:hidden">
  <button ref={button} type="button" aria-expanded={open} aria-controls={id}
    aria-label={open?closeLabel:menuLabel}
    className="flex min-h-11 min-w-11 items-center justify-center rounded border border-line bg-paper px-2 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon"
    onClick={()=>setOpen(v=>!v)}>
   <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{open?<path d="m6 6 12 12M18 6 6 18"/>:<path d="M4 6h16M4 12h16M4 18h16"/>}</svg>
   <span className="sr-only">{open?closeLabel:menuLabel}</span>
  </button>
  <nav id={id} aria-label={menuLabel} hidden={!open} className="absolute inset-x-0 top-full max-h-[70dvh] overflow-y-auto border-b border-line bg-paper px-5 py-3 text-ink shadow-lg lg:hidden">
   {[...items,{key:'search',href:'/search',label:searchLabel}].map(item=><Link key={item.key} href={item.href} onClick={()=>setOpen(false)} aria-current={pathname===item.href?'page':undefined} className="block min-h-12 border-b border-line py-3 text-base font-bold last:border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon">{item.label}</Link>)}
  </nav>
 </div>;
}
