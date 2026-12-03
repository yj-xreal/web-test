import { NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const nextIntlMiddleware = createMiddleware(routing);

const STATIC_EXTENSIONS = [
  '.js',
  '.css',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.woff',
  '.woff2',
  '.ico',
  '.map',
  '.ttf',
  '.eot',
  '.webp',
  '.avif',
  '.json',
  '.pdf',
  '.glb',
  '.gltf',
  '.txt'
];

function normalizePath(path: string) {
  return path !== '/' && path.endsWith('/') ? path.slice(0, -1) : path;
}

export async function proxy(req: NextRequest) {
  const pathname = normalizePath(req.nextUrl.pathname);

  if (STATIC_EXTENSIONS.some(ext => pathname.endsWith(ext))) {
    return NextResponse.next();
  }

  return nextIntlMiddleware(req);
}

export const config = {
  matcher: ['/((?!api|trpc|_next|_vercel|ota|user-channels|hand|xreal-link|xbx/|sitemap.*\\.xml|robots.txt|manifest.webmanifest|.*\\..*).*)']
};
