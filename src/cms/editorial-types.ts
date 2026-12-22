import type { Image } from './types';
import type { ComponentProps } from 'react';
import type { RichText } from '@payloadcms/richtext-lexical/react';
export type LocalText={en?:string;am?:string};
export type RichData=ComponentProps<typeof RichText>['data'];
export type SiteSettings={contentInitialized?:boolean;homepageHero?:Image;statementImage?:Image;websiteLogo?:Image;showHero?:boolean;heroHeight?:'compact'|'standard'|'tall';heroCardPosition?:'left'|'right';heroImageFit?:'cover'|'contain';homeSectionOrder?:'standard'|'mission-first'|'spaces-first';showHomeEvents?:boolean;showStatement?:boolean;showHomeSpaces?:boolean;showVisit?:boolean;showEventsNav?:boolean;showSpacesNav?:boolean;showArtistsNav?:boolean;showAboutNav?:boolean;showStoriesNavigation?:boolean;instagramUrl?:string;facebookUrl?:string;youtubeUrl?:string;palaceMuseumUrl?:string};
export type SpaceEntry={_id:string;slug?:{current?:string};title?:LocalText;description?:LocalText;amharicLabel?:string;caption?:LocalText;showOnHome?:boolean;image?:Image};
export type ArtistEntry={_id:string;title?:LocalText;bio?:{en?:RichData;am?:RichData};image?:Image};
export type PageEntry={_id:string;slug?:{current?:string};title?:LocalText;eyebrow?:LocalText;body?:{en?:RichData;am?:RichData};image?:Image;showInNavigation?:boolean;navigationLabel?:LocalText};
export function localText(value:LocalText|undefined,locale:string){return value?.[locale==='am'?'am':'en']??value?.en??value?.am??'';}
