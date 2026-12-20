import '@fontsource-variable/inter';
import './app.css';
import './bridge';
import { createRoot } from 'react-dom/client';
// drei's floating labels are detached twice when the 3D view unmounts; ignore the second removal.
const remove = Node.prototype.removeChild;
Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T { return child.parentNode === null ? child : remove.call(this, child) as T; };
import Page from '@/app/page';
createRoot(document.getElementById('root')!).render(<Page />);
