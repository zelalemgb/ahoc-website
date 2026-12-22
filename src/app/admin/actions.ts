'use server';
import { redirect } from 'next/navigation';
import { signInDemo, signOutDemo } from '@/lib/admin/session';

export async function login(form: FormData) {
  const user = String(form.get('username') ?? '').slice(0, 120);
  const password = String(form.get('password') ?? '').slice(0, 250);
  if (!(await signInDemo(user, password))) redirect('/admin?error=1');
  redirect('/admin');
}

export async function logout() {
  await signOutDemo();
  redirect('/admin');
}
