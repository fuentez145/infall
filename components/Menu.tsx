'use client';

import { useEffect, useRef } from 'react';
import { links } from '@/lib/links';

/** The section links for phones. Opens without JavaScript too; the script only closes it again. */
export default function Menu() {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = box.current!;
    const away = (e: PointerEvent) => { if (!el.contains(e.target as Node)) el.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && el.open) { el.open = false; el.querySelector('summary')!.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, []);
  return (
    <details className="menu" ref={box}>
      <summary>Menu</summary>
      <nav aria-label="Main">
        {links.map((l) => <a key={l.href} href={l.href} data-spy={l.spy} onClick={() => { box.current!.open = false; }}>{l.name}</a>)}
      </nav>
    </details>
  );
}
