import { defineMiddleware } from 'astro:middleware';
import { resolveMember, isAdmin } from './lib/auth';

/** Route prefixes that require a signed-in member, and those that require an admin. */
const MEMBER_ROUTES = ['/dashboard'];
const ADMIN_ROUTES = ['/admin'];

const startsWithAny = (path: string, prefixes: string[]) =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

export const onRequest = defineMiddleware(async (context, next) => {
  // One address per page for search engines: www and a trailing slash both
  // serve the same page, so they redirect permanently to the bare form.
  const { hostname, pathname: requested } = context.url;
  const isRead = context.request.method === 'GET' || context.request.method === 'HEAD';
  if (isRead && (hostname.startsWith('www.') || (requested.length > 1 && requested.endsWith('/')))) {
    const target = new URL(context.url);
    target.hostname = hostname.replace(/^www\./, '');
    target.pathname = requested.length > 1 ? requested.replace(/\/+$/, '') : requested;
    return context.redirect(target.href, 301);
  }

  const member = await resolveMember(context.cookies);
  context.locals.member = member;
  context.locals.isAdmin = isAdmin(member);

  const { pathname } = context.url;

  if (!member && startsWithAny(pathname, [...MEMBER_ROUTES, ...ADMIN_ROUTES])) {
    // Carry the destination so login can return the member where they meant to go.
    const destination = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${destination}`);
  }

  if (startsWithAny(pathname, ADMIN_ROUTES) && !context.locals.isAdmin) {
    return new Response('Not found', { status: 404 });
  }

  const response = await next();

  // Pages go out as plain "text/html". Link-preview readers (WhatsApp's among
  // them) don't all sniff the <meta charset>, so name it in the header too.
  if (response.headers.get('content-type') === 'text/html') {
    response.headers.set('content-type', 'text/html; charset=utf-8');
  }
  return response;
});
