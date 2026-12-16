#!/usr/bin/env node
/**
 * Pings IndexNow (Bing, Yandex, Seznam, Naver, Yep) with every URL in the
 * built sitemap, after a production deploy build.
 *
 * Google does not use IndexNow; it reads /sitemap.xml (listed in robots.txt)
 * and the sitemap submitted in Search Console.
 *
 * Runs automatically as `postbuild`. Skips anything that is not a Vercel
 * production build. Advisory only: it never fails the build.
 *   INDEXNOW_FORCE=1 npm run postbuild   # run by hand
 */
import { readFileSync, existsSync } from 'node:fs';

const HOST = process.env.INDEXNOW_HOST || 'www.blueridgeasphaltpaving.com';
const KEY = process.env.INDEXNOW_KEY || '3ef8a81ce186414ca3235bebb5072f22';
const SITEMAP_FILES = (process.env.INDEXNOW_SITEMAP || '.next/server/app/sitemap.xml.body').split(',');

const log = (m) => console.log(`[indexnow] ${m}`);

const isProd = process.env.VERCEL_ENV === 'production';
const forced = process.env.INDEXNOW_FORCE === '1' || process.argv.includes('--force');

async function main() {
  if (!isProd && !forced) return log('skipping (not a production build)');
  const file = SITEMAP_FILES.find((f) => existsSync(f));
  if (!file) return log(`no built sitemap found (${SITEMAP_FILES.join(', ')})`);
  const urls = [...readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].trim())
    .filter((u) => new URL(u).host === HOST);
  if (!urls.length) return log('sitemap has no URLs for this host');
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
    signal: AbortSignal.timeout(15000),
  });
  log(`submitted ${urls.length} URLs for ${HOST}: HTTP ${res.status}`);
}

main().catch((e) => log(`failed (ignored): ${e.message}`));
