import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LogoMark } from './logo-mark';
import type {Image} from '@/cms/types';

/** AHOC lockup: the official arch monogram + tracked wordmark. */
export function Logo({image}:{image?:Image}) {
  const t = useTranslations('meta');
  return (
    <Link href="/" className="flex items-center gap-3" aria-label={t('siteName')}>
      {image?.url?<img src={image.url} alt={image.alt??t('siteName')} className="h-11 w-auto object-contain"/>:<LogoMark className="h-11 w-auto" />}
      {/* Wordmark only — the team asked for no strapline beneath the name. */}
      <span className="font-display text-[15px] uppercase leading-none tracking-[0.14em]">
        {t('wordmark')}
      </span>
    </Link>
  );
}
