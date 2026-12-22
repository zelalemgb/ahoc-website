/* eslint-disable @next/next/no-img-element */
/** Opian official logo and visual identity. The native Payload form owns authentication. */
export function StaffLoginBrand(){
 return <div className="opian-login-brand">
  <div className="opian-auth-wordmark"><img src="/images/opian-auth-logo.svg" alt="Opian Health" width={244} height={106}/></div>
  <div className="opian-login-heading">
   <p className="opian-auth-eyebrow">WEBSITE STUDIO</p>
   <h1>Welcome back<span className="opian-auth-period">.</span></h1>
   <p>Sign in to manage your website.</p>
  </div>
 </div>
}
export function StaffLoginFooter(){
 return <p className="opian-auth-footer">Authorised staff only.</p>
}
