import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LogoMark } from './logo-mark';
import type {Image} from '@/cms/types';

/** AHOC lockup: the official arch monogram + tracked wordmark. */
export function Logo({image}:{image?:Image}) {
  const t = useTranslations('meta');
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3" aria-label={t('siteName')}>
      {image?.url?<img src={image.url} alt={image.alt??t('siteName')} className="h-10 w-auto shrink-0 object-contain sm:h-11"/>:<LogoMark className="h-10 w-auto shrink-0 sm:h-11" />}
      {/* Wordmark only — the team asked for no strapline beneath the name. */}
      <span className="font-display min-w-0 text-[12px] uppercase leading-tight tracking-[0.07em] sm:text-[15px] sm:leading-none sm:tracking-[0.14em]">
        {t('wordmark')}
      </span>
    </Link>
  );
}
