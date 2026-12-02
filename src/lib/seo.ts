import type { Member, Post, Tournament } from './types';

/**
 * Structured data (schema.org JSON-LD) for search engines. The layout always
 * describes the club and the site; a page adds what it is about — a story, a
 * tournament, a member — and the breadcrumb trail that leads to it.
 *
 * Everything here is built from records already on the page, so the markup
 * can never claim something a visitor can't see.
 */

export const SITE_URL = 'https://shuttlersunited.com';
const CLUB_ID = `${SITE_URL}/#club`;
const SITE_ID = `${SITE_URL}/#website`;

export type Schema = Record<string, unknown>;

const absolute = (path: string) => new URL(path, SITE_URL).href;

/** "2026-11-28 16:16:46.193Z" → ISO 8601. */
const iso = (stamp: string) => new Date(stamp).toISOString();

/** Every tournament the club has played is in Nagaland. */
const placeIn = (locality: string | undefined) => ({
  '@type': 'PostalAddress',
  ...(locality ? { addressLocality: locality } : {}),
  addressRegion: 'Nagaland',
  addressCountry: 'IN',
});

export const club: Schema = {
  '@type': 'SportsOrganization',
  '@id': CLUB_ID,
  name: 'Shuttlers United',
  alternateName: 'Shuttlers United Badminton Club',
  url: `${SITE_URL}/`,
  logo: absolute('/apple-touch-icon.png'),
  image: absolute('/og.jpg'),
  description:
    'A badminton club in Dimapur, Nagaland: club nights, member profiles, tournament draws and results.',
  sport: 'Badminton',
  email: 'admin@shuttlersunited.com',
  address: placeIn('Dimapur'),
  areaServed: { '@type': 'AdministrativeArea', name: 'Nagaland, India' },
};

export const website: Schema = {
  '@type': 'WebSite',
  '@id': SITE_ID,
  name: 'Shuttlers United',
  url: `${SITE_URL}/`,
  inLanguage: 'en-IN',
  publisher: { '@id': CLUB_ID },
};

/** Home is implied; pass the trail after it, ending with the current page. */
export function breadcrumbs(trail: { name: string; path: string }[]): Schema {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...trail].map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absolute(crumb.path),
    })),
  };
}

export function newsArticle(post: Post, image: string | null): Schema {
  const author = post.expand?.author;
  return {
    '@type': 'NewsArticle',
    '@id': `${absolute(`/news/${post.slug}`)}#article`,
    mainEntityOfPage: absolute(`/news/${post.slug}`),
    headline: post.title,
    description: post.summary,
    ...(image ? { image: [absolute(image)] } : {}),
    datePublished: iso(post.published_at),
    dateModified: iso(post.updated || post.published_at),
    author: author
      ? { '@type': 'Person', name: author.name, url: absolute(`/members/${author.slug}`) }
      : { '@id': CLUB_ID },
    publisher: { '@id': CLUB_ID },
    inLanguage: 'en-IN',
    ...(post.expand?.tournament
      ? { about: { '@id': `${absolute(`/tournaments/${post.expand.tournament.slug}`)}#event` } }
      : {}),
  };
}

export function sportsEvent(tournament: Tournament, image: string | null): Schema {
  const url = absolute(`/tournaments/${tournament.slug}`);
  // A tournament known only by its year has no real date to give.
  const dated = !tournament.date_label;
  return {
    '@type': 'SportsEvent',
    '@id': `${url}#event`,
    name: tournament.name,
    url,
    sport: 'Badminton',
    ...(tournament.description ? { description: tournament.description } : {}),
    ...(dated ? { startDate: iso(tournament.start_date) } : {}),
    ...(dated && tournament.end_date ? { endDate: iso(tournament.end_date) } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: tournament.venue || tournament.city || 'Nagaland',
      address: placeIn(tournament.city),
    },
    ...(tournament.organizer
      ? { organizer: { '@type': 'Organization', name: tournament.organizer } }
      : {}),
    image: [absolute(image ?? '/og.jpg')],
  };
}

export function memberProfile(member: Member, image: string | null): Schema {
  const url = absolute(`/members/${member.slug}`);
  return {
    '@type': 'ProfilePage',
    '@id': url,
    url,
    ...(member.updated ? { dateModified: iso(member.updated) } : {}),
    mainEntity: {
      '@type': 'Person',
      name: member.name,
      ...(member.bio ? { description: member.bio } : {}),
      ...(image ? { image: absolute(image) } : {}),
      ...(member.city ? { homeLocation: { '@type': 'Place', address: placeIn(member.city) } } : {}),
      memberOf: { '@id': CLUB_ID },
      knowsAbout: 'Badminton',
    },
  };
}

/**
 * One <script type="application/ld+json"> for the whole page. "<" is escaped
 * so a title containing "</script>" can't close the tag early.
 */
export function jsonLd(schemas: Schema[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': schemas }).replace(
    /</g,
    '\\u003c',
  );
}
