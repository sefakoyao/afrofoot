'use client';

import { useSyncExternalStore } from 'react';
import { readParts, type Part } from './drills';

/**
 * Trainings and exercises a coach has downloaded to this device, to play without internet.
 * - The list (title, parts, players: no names of people) is in localStorage.
 * - The page that plays them (/downloads, which has every exercise in it) and its scripts, styles and fonts are in the
 *   browser's cache; public/sw.js opens it when there is no connection.
 * Signing out removes both. Being signed out for inactivity does not: that would happen on the way to the pitch.
 */
export interface Download { key: string; title: string; players: number; parts: Part[] }
const KEY = 'af-downloads', CACHE = 'afc-downloads', PAGE = '/downloads', CHANGED = 'af-downloads-changed';
const NONE: Download[] = [];

let raw: string | null = null, list = NONE;
function read(): Download[] {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (now !== raw) {
    raw = now;
    try {
      const v: unknown = JSON.parse(now ?? '[]');
      list = Array.isArray(v) ? v.filter((x) => x && typeof x.key === 'string' && typeof x.title === 'string' && Number.isInteger(x.players)).map((x) => ({ key: x.key, title: x.title, players: x.players, parts: readParts(x.parts) })).filter((x) => x.parts.length) : NONE;
    } catch { list = NONE; }
  }
  return list;
}
function write(next: Download[]) {
  if (next.length) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGED));
}
const listen = (f: () => void) => {
  window.addEventListener('storage', f); window.addEventListener(CHANGED, f);
  return () => { window.removeEventListener('storage', f); window.removeEventListener(CHANGED, f); };
};
export const useDownloads = () => useSyncExternalStore(listen, read, () => NONE);
export const useOnline = () => useSyncExternalStore((f) => {
  window.addEventListener('online', f); window.addEventListener('offline', f);
  return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); };
}, () => navigator.onLine, () => true);
export const hasDownloads = () => read().length > 0;
export const canDownload = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window;

/** Saves the page and everything it needs. The page itself goes in last, so a broken download never replaces a good one. */
async function savePage(): Promise<void> {
  const cache = await caches.open(CACHE);
  const got = async (path: string) => { const r = await fetch(path); if (!r.ok || r.redirected) throw new Error(`${path} ${r.status}`); return r; };
  const html = await (await got(PAGE)).text(); // signed out: redirected to /login, so nothing is saved
  const files = new Set(['/afc-logo.png', '/icon.png']);
  for (const m of html.matchAll(/static\/(?:chunks|css|media)\/[^"'\\\s)<>?]+\.(?:js|css|woff2)/g)) files.add(`/_next/${m[0]}`);
  const add = async (path: string) => {
    const have = await cache.match(path, { ignoreSearch: true });
    if (have) return have;
    const r = await got(path);
    await cache.put(path, r.clone());
    return r;
  };
  await Promise.all([...files].filter((f) => f.endsWith('.css')).map(async (f) => {
    for (const m of (await (await add(f)).text()).matchAll(/url\(["']?([^"')]+\.woff2)/g)) files.add(new URL(m[1]!, location.origin + f).pathname);
  }));
  await Promise.all([...files].map(add));
  await cache.put(PAGE, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const old of await cache.keys()) { const p = new URL(old.url).pathname; if (p !== PAGE && !files.has(p)) await cache.delete(old); }
}

export async function download(item: Download): Promise<void> {
  await navigator.serviceWorker.register('/sw.js');
  await Promise.all([navigator.serviceWorker.ready, savePage()]);
  void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clear it when space runs low
  write([item, ...read().filter((x) => x.key !== item.key)].slice(0, 60));
}
export const removeDownload = (key: string) => write(read().filter((x) => x.key !== key));
/** After a new release or a change of language the saved page is renewed while there is a connection. */
export async function renewDownloads(): Promise<void> {
  if (canDownload() && hasDownloads() && navigator.onLine) await savePage().catch(() => { /* the old copy still works */ });
}
/** Signing out: nothing stays on the device. */
export function clearDownloads(): void {
  try { write([]); void caches.delete(CACHE); } catch { /* nothing was stored */ }
}
