'use client';
import { useState } from 'react';
import { logout } from './actions';

const tools = [
  { label: 'Hero & feature settings', description: 'Upload the homepage image and switch approved sections.', href: '/studio/structure/siteSettings' },
  { label: 'Events & exhibitions', description: 'Create or edit dates, descriptions, venue and images.', href: '/studio/structure/event' },
  { label: 'Stories & articles', description: 'Write stories and upload cover images.', href: '/studio/structure/newsPost' },
  { label: 'Spaces & team', description: 'Edit structured venue and team information.', href: '/studio/structure' },
];
const pages = [['Homepage','/en'],["What’s On",'/en/whats-on'],['Stories','/en/news'],['Spaces','/en/spaces']] as const;

export function Workspace({user}: {user: string}) {
  const [page, setPage] = useState<string>('/en');
  const [rev, setRev] = useState(0);
  const [panel, setPanel] = useState<'content'|'agent'>('content');
  const [studio, setStudio] = useState('/studio/structure');
  const [mobile, setMobile] = useState(false);
  const [agent, setAgent] = useState('codex');
  const [draft, setDraft] = useState('');
  return (
    <main className="min-h-screen bg-[#e9e7e2] text-[#30262a]">
      <header className="flex flex-wrap items-center gap-4 border-b border-[#ded3c0] bg-white px-5 py-3">
        <img src="/logo-mark.png" alt="" className="h-9 w-9 object-contain"/>
        <div className="mr-auto"><h1 className="font-bold">AHOC / Website studio</h1><p className="text-xs text-gray-500">Staff workspace · Review environment</p></div>
        <span className="text-xs bg-amber-100 rounded-full px-3 py-1">Private preview</span>
        <span className="hidden sm:inline text-sm">{user}</span>
        <form action={logout}><button className="text-sm underline">Sign out</button></form>
      </header>
      <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,3fr)_minmax(360px,2fr)]">
        <section className="rounded-xl border bg-white overflow-hidden min-w-0">
          <div className="flex flex-wrap items-center gap-3 border-b p-3 text-sm">
            <strong className="mr-auto">Website preview</strong>
            <label>Page <select value={page} onChange={e=>{setPage(e.target.value);setRev(v=>v+1)}} className="border rounded p-1 ml-1">{pages.map(([label,path])=><option key={path} value={path}>{label}</option>)}</select></label>
            <button onClick={()=>setMobile(v=>!v)} className="border rounded px-2 py-1">{mobile?'Desktop':'Mobile'}</button>
            <button onClick={()=>setRev(v=>v+1)} className="border rounded px-2 py-1">Refresh</button>
          </div>
          <div className="bg-[#f5f4f2] px-3 py-2 text-xs text-gray-600">Published content in the review environment. Save/publish drafts in Content, then refresh.</div>
          <div className="bg-[#dedbd5] p-2 min-h-[700px] flex justify-center">
            <iframe title="Website review preview" key={rev} src={page} sandbox="allow-same-origin allow-scripts allow-forms" className="border rounded bg-white" style={{width:mobile?'390px':'100%',minHeight:'700px'}}/>
          </div>
        </section>
        <section className="rounded-xl border bg-white overflow-hidden min-w-0">
          <div className="flex gap-2 border-b p-3">
            {(['content','agent'] as const).map(x=><button key={x} onClick={()=>setPanel(x)} className={'rounded-md px-3 py-2 font-bold text-sm '+(panel===x?'bg-maroon text-white':'bg-gray-100')}>{x==='content'?'Content manager':'Agent chat'}</button>)}
          </div>
          {panel==='content' ? (
            <div>
              <div className="p-4"><h2 className="font-bold text-lg">Manage the website</h2><p className="text-sm text-gray-600 mb-4">Select a section. Sanity enforces its own editor account and publish permissions.</p>
                <div className="grid grid-cols-2 gap-2">{tools.map(t=><button key={t.label} onClick={()=>setStudio(t.href)} className="text-left rounded border p-3 hover:border-maroon"><strong className="text-sm block">{t.label}</strong><span className="text-xs text-gray-600">{t.description}</span></button>)}</div>
                <a className="text-sm underline mt-3 block" href={studio} target="_blank" rel="noreferrer">Open content editor in a new tab if sign-in needs it</a>
              </div>
              <iframe key={studio} title="Sanity content editor" src={studio} className="w-full border-t" style={{height:'520px'}}/>
            </div>
          ) : (
            <div className="p-5 flex flex-col gap-4 min-h-[650px]">
              <div className="flex items-center justify-between text-sm"><strong>Coding assistant</strong><select value={agent} onChange={e=>setAgent(e.target.value)} className="border rounded p-2"><option value="codex">Codex</option><option value="claude">Claude</option></select></div>
              <div className="border rounded-lg p-4"><div className="text-xs text-gray-500">Proposed initial credit per staff account</div><div className="font-bold text-2xl">$10.00</div><p className="text-xs text-gray-500">Not allocated yet · no paid runs enabled</p></div>
              <div className="rounded-lg bg-[#f6f1e7] p-4 text-sm"><strong>How can I help?</strong><p className="mt-1">Ask for a layout change, a new component, or a feature improvement. The agent will prepare a separate draft for review once the organization connects its coding service.</p></div>
              <div className="flex flex-wrap gap-2">{['Make the hero image larger','Show upcoming exhibitions above stories','Add an artist profile grid'].map(x=><button key={x} onClick={()=>setDraft(x)} className="border rounded px-2 py-1 text-xs">{x}</button>)}</div>
              <div className="mt-auto"><label className="text-sm font-bold">Your request<textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Describe your change…" className="mt-2 w-full border rounded p-3 min-h-24 font-normal"/></label>
                <button disabled className="bg-maroon text-white rounded px-4 py-2 mt-2 opacity-50">Send · awaiting agent connection</button><p className="text-xs text-gray-500 mt-2">The provider and isolated runner are not configured. No code or paid requests are sent from this screen.</p></div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
