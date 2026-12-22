import {useTranslations,useLocale} from 'next-intl';
import {localText,type SiteSettings,type PageEntry} from '@/cms/editorial-types';
import { Link } from '@/i18n/navigation';
import { Logo } from '@/components/ui/logo';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { MobileNavigation } from '@/components/layout/mobile-navigation';

// Four sections per the team's October brief. Programs folds into What's On;
// Library and Shop are now rooms described on the Spaces page, not destinations.
const NAV = [
  { key: 'whatsOn', href: '/whats-on' },
  { key: 'spaces', href: '/spaces' },
  { key: 'artists', href: '/artists' },
  { key: 'about', href: '/about' },
] as const;

export function Header({settings,pages=[]}:{settings?:SiteSettings|null;pages?:PageEntry[]}) {
  const t=useTranslations('nav');const locale=useLocale();
  const visibility=[settings?.showEventsNav,settings?.showSpacesNav,settings?.showArtistsNav,settings?.showAboutNav];
  const nav=[...NAV.filter((_,i)=>visibility[i]!==false).map(x=>({...x,label:t(x.key)})),...(settings?.showStoriesNavigation?[{key:'news',href:'/news',label:t('news')}]:[])];
  const extra=pages.filter(p=>p.showInNavigation&&p.slug?.current).map(p=>({key:p._id,href:'/p/'+p.slug!.current,label:localText(p.navigationLabel,locale)||localText(p.title,locale)}));

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur">
      <div data-ahoc-design="header-inner" className="mx-auto flex max-w-shell items-center justify-between gap-2 px-3 py-3 sm:gap-6 sm:px-10 sm:py-4">
        <div className="min-w-0 flex-1 lg:flex-none"><Logo image={settings?.websiteLogo}/></div>

        <nav data-ahoc-design="navigation" className="hidden items-center gap-8 text-sm font-bold lg:flex">
          {[...nav,...extra].map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="relative py-1.5 after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-maroon after:transition-[width] after:duration-300 hover:after:w-full"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 text-[13px] font-bold sm:gap-4">
          <LocaleSwitcher />
          {/* Admission is the Palace's own entrance fee, so AHOC sells nothing
              here — the Tickets button is gone. The /tickets routes and payment
              code are left in place pending a decision on ticketed events. */}
          <Link href="/search" className="hidden sm:inline hover:text-maroon">
            {t('search')}
          </Link>
          <MobileNavigation items={[...nav,...extra]} menuLabel={t('menu')} closeLabel={t('closeMenu')} searchLabel={t('search')}/>
        </div>
      </div>
    </header>
  );
}
