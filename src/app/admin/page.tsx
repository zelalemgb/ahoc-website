import { configured, staffSession } from '@/lib/admin/session';
import { login } from './actions';
import { Workspace } from './workspace';
export const dynamic = 'force-dynamic';
export default async function AdminPage({ searchParams }: { searchParams: Promise<{error?: string}> }) {
  const user = await staffSession();
  const {error} = await searchParams;
  return user ? <Workspace user={user}/> : (
    <main className="min-h-screen bg-[#512934] flex items-center justify-center p-6">
      <section className="w-full max-w-md bg-[#f6f1e7] rounded-xl p-10 shadow-xl">
        <img src="/logo-mark.png" alt="AHOC" className="w-14 mb-6"/>
        <p className="text-xs font-bold tracking-[.2em] uppercase text-maroon">Addis House of Culture</p>
        <h1 className="text-3xl font-bold mt-3 mb-2">Staff workspace</h1>
        <p className="text-sm opacity-70 mb-8">Manage the culture centre’s website and review changes.</p>
        {!configured() && <p className="rounded bg-amber-100 p-3 text-sm mb-4">Staff preview access has not yet been configured. Contact the administrator.</p>}
        {error && <p role="alert" className="text-red-700 text-sm mb-4">Incorrect username or password.</p>}
        <form action={login} className="grid gap-4">
          <label className="text-sm font-medium">Username<input name="username" required autoComplete="username" className="w-full rounded-md border border-line p-3 mt-1 bg-white"/></label>
          <label className="text-sm font-medium">Password<input type="password" name="password" required autoComplete="current-password" className="w-full rounded-md border border-line p-3 mt-1 bg-white"/></label>
          <button disabled={!configured()} className="bg-maroon text-white p-3 rounded-md font-bold disabled:opacity-50">Sign in</button>
        </form>
        <p className="text-xs opacity-60 mt-6">Private review environment. No public release is made from this login.</p>
      </section>
    </main>
  );
}
