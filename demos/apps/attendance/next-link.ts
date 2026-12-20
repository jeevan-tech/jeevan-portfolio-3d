import { createElement } from 'react';
export default ({ href, children, ...p }: any) => createElement('a', { href, ...p }, children);
