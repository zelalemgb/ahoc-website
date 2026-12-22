'use client';
/* eslint-disable @next/next/no-img-element */
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {usePathname} from 'next/navigation';
import {toast} from '@payloadcms/ui';

const login='/cms/login',forgot='/cms/forgot';
/** Presentation shell only. Never invokes or replaces a login/recovery action. */
export function StaffAuthRouteFrame(){
 const pathname=usePathname();
 const previous=useRef(pathname);
 const [recoveryMount,setRecoveryMount]=useState<HTMLElement|null>(null);
 useLayoutEffect(()=>{
   // Dismiss the previous auth form's feedback when leaving that form, not
   // the native form's new validation errors or recovery result.
   const from=previous.current;
   if(from!==pathname&&((from===login&&pathname===forgot)||(from===forgot&&pathname===login)))toast.dismiss();
   previous.current=pathname;
 },[pathname]);
 useLayoutEffect(()=>{
   if(pathname!==forgot){setRecoveryMount(null);return;}
   let mount:HTMLDivElement|undefined;
   const observe=()=>{
     const form=document.querySelector('.forgot-password__form');
     const wrap=form?.closest('.template-minimal__wrap');
     if(!form||!wrap||mount)return;
     mount=document.createElement('div');
     mount.className='opian-recovery-brand';
     wrap.insertBefore(mount,form);
     setRecoveryMount(mount);
   };
   observe();
   const observer=new MutationObserver(observe);
   observer.observe(document.body,{childList:true,subtree:true});
   return()=>{observer.disconnect();mount?.remove();};
 },[pathname]);
 const authPage=pathname===login||(pathname===forgot&&!!recoveryMount);
 return <>
  {authPage&&<aside className="opian-auth-panel" aria-hidden="true">
    <div className="opian-auth-panel__inner">
      <p className="opian-auth-panel__eyebrow"><span/> OPIAN · WEBSITE STUDIO</p>
      <h2>Decision quality<br/>at scale<span className="opian-auth-period">.</span></h2>
      <div className="opian-auth-panel__rule"/>
    </div>
    <p className="opian-auth-panel__footer">Addis Ababa, Ethiopia</p>
  </aside>}
  {pathname===forgot&&recoveryMount&&createPortal(<>
    <div className="opian-auth-wordmark"><img src="/images/opian-auth-logo.svg" alt="Opian Health" width={244} height={106}/></div>
    <p className="opian-auth-eyebrow">ACCOUNT RECOVERY</p>
  </>,recoveryMount)}
 </>;
}
