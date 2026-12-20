import { Suspense, lazy, type ComponentType } from 'react';
export default function dynamic(load: () => Promise<any>, o: { loading?: ComponentType } = {}) {
  const C = lazy(async () => { const m = await load(); return { default: m.default ?? m }; }), L = o.loading;
  return (p: any) => <Suspense fallback={L ? <L /> : null}><C {...p} /></Suspense>;
}
