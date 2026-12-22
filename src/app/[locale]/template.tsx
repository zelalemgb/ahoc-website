'use client';
import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';

/** Next remounts route templates when navigation commits. The parent studio
 * compares the visible route subtree's marker with the iframe URL, target
 * language and saved draft ID before enabling review. */
export default function PreviewPageTemplate({children}:{children:ReactNode}){
 const pathname=usePathname();
 return <><span hidden data-ahoc-rendered-path={pathname}/>{children}</>;
}
