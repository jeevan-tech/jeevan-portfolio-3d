import '../../.src/attendance-app/src/app/globals.css';
import './demo.css';
import './bridge';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Login from '@att/app/page';
import Signup from '@att/app/signup/page';
import Forgot from '@att/app/forgot-password/page';
import Dashboard from '@att/app/dashboard/page';
import Manager from '@att/app/manager/page';
import { usePathname, useRouter } from 'next/navigation';
import { EMPLOYEE, MANAGER, skipHours } from './supabase';
const pages: Record<string, () => any> = { '/': Login, '/signup': Signup, '/forgot-password': Forgot, '/dashboard': Dashboard, '/manager': Manager };
const enter = async (email: string) => { const r = await (await fetch('/api/auth', { method: 'POST', body: JSON.stringify({ email, password: 'demo' }) })).json(); localStorage.setItem('currentUser', JSON.stringify(r.user)); return r.user.IsManager ? '/manager' : '/dashboard'; };
function App() {
  const path = usePathname(), router = useRouter(), [n, setN] = useState(0), [tip, setTip] = useState(''), Page = pages[path] ?? Login;
  const go = async (email: string) => { router.push(await enter(email)); setTip(''); setN(n + 1); };
  return <><Page key={path + n} />
    <div className="demo-bar" role="toolbar" aria-label="Demo controls"><span>{tip || 'Invented team'}</span>
      <button aria-pressed={path === '/dashboard'} onClick={() => go(EMPLOYEE)}>Employee</button><button aria-pressed={path === '/manager'} onClick={() => go(MANAGER)}>Manager</button>
      {path === '/dashboard' && <button onClick={() => { if (skipHours(EMPLOYEE, 5)) { setTip('5 hours later'); setN(n + 1); } else setTip('Check in first'); }}>Skip 5 hours</button>}</div></>;
}
document.addEventListener('click', (e) => { const a = (e.target as HTMLElement).closest?.('a[href^="/"]'); if (a) { e.preventDefault(); location.hash = a.getAttribute('href')!; } }, true);
const want = location.hash === '#/manager' ? MANAGER : EMPLOYEE;
enter(want).then((p) => { location.hash = p; createRoot(document.getElementById('root')!).render(<App />); });
