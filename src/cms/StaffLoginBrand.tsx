/* eslint-disable @next/next/no-img-element */
import { Archivo, Archivo_Black } from 'next/font/google';
const sans=Archivo({subsets:['latin'],variable:'--ahoc-login-sans',display:'swap'});
const display=Archivo_Black({subsets:['latin'],weight:'400',variable:'--ahoc-login-display',display:'swap'});

/** Presentation only; Payload's native LoginForm stays the sole credential form. */
export function StaffLoginBrand(){
 return <div className={`ahoc-login-brand ${sans.variable} ${display.variable}`}>
  <aside className="ahoc-login-art" aria-hidden="true">
   <div className="ahoc-login-art__inner">
    <div className="ahoc-login-art__eyebrow"><span/> ADDIS ABABA, ETHIOPIA</div>
    <figure className="ahoc-login-art__figure">
     <img src="/images/hero-exterior.jpg" alt="" fetchPriority="high" width={1200} height={675}/>
    </figure>
    <div className="ahoc-login-art__caption">Addis House of Culture.<br/><span>A centre for art &amp; ideas.</span></div>
   </div>
  </aside>
  <div className="ahoc-login-wordmark">
   <img src="/logo-mark.png" alt="" width={466} height={761}/>
   <span>ADDIS HOUSE<br/>OF CULTURE</span>
  </div>
  <div className="ahoc-login-heading">
   <p className="ahoc-login-eyebrow">STAFF WORKSPACE</p>
   <h1>Welcome back.</h1>
   <p>Sign in to manage the Addis House of Culture website.</p>
  </div>
 </div>
}
export function StaffLoginFooter(){
 return <p className="ahoc-login-footer">Authorised AHOC staff only.</p>
}
