'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';

/** Hosts an interactive HTML deck full screen. Keyboard focus is handed to the deck so its own controls work. */
export function DeckPresenter({ title, src, back, pdfHref }: { title: string; src: string; back: string; pdfHref: string | null }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fs, setFs] = useState(false);
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { if (!loaded) setFailed(true); }, 20000);
    return () => clearTimeout(t);
  }, [loaded]);
  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => { setIdle(false); clearTimeout(timer); timer = setTimeout(() => setIdle(true), 2500); };
    window.addEventListener('mousemove', wake);
    wake();
    return () => { document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('mousemove', wake); clearTimeout(timer); };
  }, []);

  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  return (
    <div className="presenter" data-idle={idle && loaded}>
      <div className="presenter-top">
        <Link href={back} aria-label="Exit presentation"><Icon name="arrow-left" /> Exit</Link>
        <span className="title">{title}</span>
        <span style={{ display: 'flex', gap: 8 }}>
          {pdfHref && <Link href={pdfHref}>PDF slides</Link>}
          <button onClick={toggleFs} aria-label={fs ? 'Exit full screen' : 'Full screen'}><Icon name={fs ? 'minimize' : 'maximize'} /></button>
        </span>
      </div>
      <div className="presenter-stage">
        {!loaded && !failed && <div className="presenter-state"><div className="spinner" /><p>Opening the interactive deck…</p></div>}
        {failed && !loaded && (
          <div className="presenter-state">
            <h1>The deck is taking too long</h1>
            <p>Check the connection, or present from the PDF version instead.</p>
            <div className="actions">{pdfHref && <a href={pdfHref}>Present PDF</a>}<a className="ghost" href={src} target="_blank" rel="noopener">Open deck directly</a></div>
          </div>
        )}
        <iframe
          ref={ref}
          src={src}
          title={title}
          allow="fullscreen; autoplay"
          allowFullScreen
          onLoad={() => { setLoaded(true); setFailed(false); ref.current?.focus(); }}
          style={{ opacity: loaded ? 1 : 0 }}
        />
      </div>
    </div>
  );
}
