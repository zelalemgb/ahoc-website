import type { ReactNode } from 'react';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'AHOC | Staff workspace', robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
