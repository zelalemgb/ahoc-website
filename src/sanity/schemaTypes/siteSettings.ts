import { defineType, defineField } from 'sanity';

/** Global, single-instance site settings. */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  fields: [
    defineField({ name: 'homepageHero', title: 'Homepage hero photograph', type: 'image', options: { hotspot: true }, fields: [{ name: 'alt', type: 'string', title: 'Alt text' }] }),
    defineField({ name: 'showHomeEvents', title: 'Show events on the homepage', type: 'boolean', initialValue: true }),
    defineField({ name: 'showHomeSpaces', title: 'Show spaces on the homepage', type: 'boolean', initialValue: true }),
    defineField({ name: 'showStoriesNavigation', title: 'Show Stories in website navigation', type: 'boolean', initialValue: false }),
    defineField({ name: 'title', title: 'Site title', type: 'localeString' }),
    defineField({ name: 'tagline', title: 'Tagline', type: 'localeString' }),
    defineField({ name: 'description', title: 'Description', type: 'localeText' }),
    defineField({
      name: 'socialLinks',
      title: 'Social links',
      type: 'array',
      of: [
        {
          type: 'object',
          fields: [
            { name: 'platform', type: 'string', title: 'Platform' },
            { name: 'url', type: 'url', title: 'URL' },
          ],
        },
      ],
    }),
  ],
  preview: { prepare: () => ({ title: 'Site settings' }) },
});
