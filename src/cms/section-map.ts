export type ContentLocale = 'en' | 'am';
export type ContentCollection = 'site-copy' | 'events' | 'stories' | 'spaces' | 'artists' | 'pages' | 'media' | 'website-settings';
export type ContentSection = { id: string; label: string; description: string; prefixes?: string[]; collection?: ContentCollection; settings?: string[]; pageSlug?: string };

export const contentSections: ContentSection[] = [
  {id:'hero',label:'Homepage · Hero',description:'Hero image, introductory copy and featured programme.',prefixes:['home.featured.','home.planVisit'],settings:['homepageHero','showHero','heroHeight','heroCardPosition','heroImageFit']},
  {id:'mission',label:'Homepage · Mission',description:'Mission statement and accompanying photograph.',prefixes:['home.statement.'],settings:['statementImage','showStatement']},
  {id:'home-events',label:'Homepage · Events',description:'Programme headings and visibility. Edit actual events under Events.',prefixes:['home.whatsOn.'],settings:['showHomeEvents']},
  {id:'home-spaces',label:'Homepage · Spaces',description:'Space headings and visibility. Edit individual spaces under Spaces.',prefixes:['home.spaces.'],settings:['showHomeSpaces','homeSectionOrder']},
  {id:'home-visit',label:'Homepage · Visitor information',description:'Opening hours, location and admission details.',prefixes:['home.visit.'],settings:['showVisit','palaceMuseumUrl']},
  {id:'events',label:'Events',description:'Exhibitions, screenings, performances, talks and workshops.',collection:'events',prefixes:['calendar.']},
  {id:'stories',label:'Stories',description:'Published and draft articles from the team.',collection:'stories',prefixes:['stories.'],settings:['showStoriesNavigation']},
  {id:'spaces',label:'Spaces',description:'Existing gallery, auditorium, café and other spaces.',collection:'spaces',prefixes:['spaces.'],settings:['showSpacesNav']},
  {id:'artists',label:'Artists',description:'Artist profiles, biographies and portraits.',collection:'artists',prefixes:['artists.'],settings:['showArtistsNav']},
  ...[['about','About'],['visit','Visit'],['contact','Contact'],['programs','Programs'],['library','Library'],['shop','Shop'],['support','Support']].map(([pageSlug,label])=>({id:pageSlug!,label:label!,description:'Page content and images.',collection:'pages' as const,pageSlug:pageSlug!})),
  {id:'pages',label:'All pages',description:'Existing pages and custom pages, including navigation labels.',collection:'pages'},
  {id:'navigation',label:'Navigation & identity',description:'Website identity, menu wording and feature visibility.',prefixes:['meta.','nav.'],settings:['websiteLogo','showEventsNav','showSpacesNav','showArtistsNav','showAboutNav','showStoriesNavigation']},
  {id:'footer',label:'Footer',description:'Contact links, address, social profiles and footer wording.',prefixes:['footer.'],settings:['instagramUrl','facebookUrl','youtubeUrl']},
  {id:'other',label:'Search & common text',description:'Search wording and general website messages.',prefixes:['search.','common.']},
  {id:'media',label:'Media library',description:'Existing uploaded images; replace images by selecting a new asset inside the relevant record.',collection:'media'},
];

export const fieldLabels:Record<string,string>={
 'home.featured.emptyTitle':'Hero headline (when no event is featured)',
 'home.featured.emptyBlurb':'Hero description (when no event is featured)',
 'home.planVisit':'Plan your visit button',
 'home.statement.body':'Mission statement',
 'home.statement.amharic':'Mission caption',
 homepageHero:'Hero photograph',statementImage:'Mission photograph',websiteLogo:'Website logo',
};
export function contentLabel(key:string) {
 return fieldLabels[key]??key.split('.').slice(-1)[0]!.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
}
export function matchesCopy(section:ContentSection,key:string){
 return section.prefixes?.some(prefix=>prefix.endsWith('.')?key.startsWith(prefix):key===prefix)??false;
}
export function editorUrl(collection:ContentCollection,id:string|number|'create',locale:ContentLocale) {
 return collection==='website-settings'?'/cms/globals/website-settings?locale='+locale:'/cms/collections/'+collection+'/'+encodeURIComponent(String(id))+'?locale='+locale;
}
