import '@fontsource-variable/inter';
import './app.css';
import './bridge';
import { createRoot } from 'react-dom/client';
import Home from '@/app/page';
import Simulation from '@/app/simulation/[id]/page';
import { usePathname } from './next-navigation';
const App = () => { const p = usePathname(); return p.startsWith('/simulation/') ? <Simulation key={p} /> : <Home />; };
createRoot(document.getElementById('root')!).render(<App />);
