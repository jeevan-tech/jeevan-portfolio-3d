import { useSyncExternalStore } from 'react';
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const usePathname = () => useSyncExternalStore(sub, () => location.hash.slice(1) || '/');
const router = { push: (p: string) => { location.hash = p; scrollTo(0, 0); }, back: () => { location.hash = '/'; }, refresh() {}, replace: (p: string) => { location.hash = p; } };
export const useRouter = () => router;
const cache: Record<string, { id?: string }> = {};
export const useParams = () => { const p = usePathname(); return (cache[p] ??= { id: p.match(/simulation\/(\d+)/)?.[1] }); };
