'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface Props {
  title: string;
  pdfUrl: string | null;
  pptxUrl: string | null;
  back: string;
  deckHref: string | null;
  startSlide: number;
  storageKey: string;
}

type Phase = { kind: 'loading'; progress: number } | { kind: 'ready' } | { kind: 'error'; message: string };

/**
 * Full-screen PDF presenter built on pdf.js. Pages are drawn at the screen's
 * pixel density, the next and previous slides are pre-rendered for instant
 * changes, and the original files stay available for download.
 */
export function PdfPresenter({ title, pdfUrl, pptxUrl, back, deckHref, startSlide, storageKey }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const cache = useRef(new Map<string, HTMLCanvasElement>());
  const [phase, setPhase] = useState<Phase>(pdfUrl ? { kind: 'loading', progress: 0 } : { kind: 'error', message: 'No PDF has been added to this lecture yet.' });
  const [page, setPage] = useState(Math.max(1, startSlide));
  const [count, setCount] = useState(0);
  const [idle, setIdle] = useState(false);
  const [fs, setFs] = useState(false);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [black, setBlack] = useState(false);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  /* ---------------------------------------------------------- load */
  useEffect(() => {
    if (!pdfUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
        const task = pdfjs.getDocument({ url: pdfUrl, withCredentials: false });
        task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
          if (!cancelled && total) setPhase({ kind: 'loading', progress: Math.min(1, loaded / total) });
        };
        const doc = await task.promise;
        if (cancelled) { doc.cleanup(); return; }
        docRef.current = doc;
        setCount(doc.numPages);
        setPage((p) => Math.min(p, doc.numPages));
        setPhase({ kind: 'ready' });
      } catch (e) {
        if (!cancelled) setPhase({ kind: 'error', message: 'The slides could not be opened in the browser.' });
        console.error(e);
      }
    })();
    return () => { cancelled = true; docRef.current?.cleanup(); docRef.current = null; };
  }, [pdfUrl]);

  /* ---------------------------------------------------------- sizing */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const renderToCanvas = useCallback(async (n: number): Promise<HTMLCanvasElement | null> => {
    const doc = docRef.current;
    if (!doc || !size.w || n < 1 || n > doc.numPages) return null;
    const key = `${n}@${size.w}x${size.h}`;
    const hit = cache.current.get(key);
    if (hit) return hit;
    const pg = await doc.getPage(n);
    const base = pg.getViewport({ scale: 1 });
    const pad = 0.96;
    const scale = Math.min((size.w * pad) / base.width, (size.h * pad) / base.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const vp = pg.getViewport({ scale: scale * dpr });
    const c = document.createElement('canvas');
    c.width = Math.floor(vp.width);
    c.height = Math.floor(vp.height);
    c.style.width = `${Math.floor(vp.width / dpr)}px`;
    c.style.height = `${Math.floor(vp.height / dpr)}px`;
    await pg.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
    if (cache.current.size > 12) cache.current.delete(cache.current.keys().next().value!);
    cache.current.set(key, c);
    return c;
  }, [size]);

  /* ---------------------------------------------------------- draw current, prefetch neighbours */
  useEffect(() => {
    if (phase.kind !== 'ready') return;
    let stale = false;
    (async () => {
      const src = await renderToCanvas(page);
      const dst = canvasRef.current;
      if (stale || !src || !dst) return;
      dst.width = src.width; dst.height = src.height;
      dst.style.width = src.style.width; dst.style.height = src.style.height;
      dst.getContext('2d')!.drawImage(src, 0, 0);
      dst.classList.remove('fading');
      renderToCanvas(page + 1); renderToCanvas(page - 1);
    })();
    const url = new URL(window.location.href);
    url.searchParams.set('slide', String(page));
    window.history.replaceState(null, '', url);
    try { sessionStorage.setItem(storageKey, String(page)); } catch { /* storage unavailable */ }
    return () => { stale = true; };
  }, [page, phase.kind, renderToCanvas, storageKey]);

  /* ---------------------------------------------------------- navigation */
  const pageRef = useRef(page);
  pageRef.current = page;
  const go = useCallback((n: number) => {
    const target = Math.max(1, Math.min(count || 1, n));
    setBlack(false);
    if (target !== pageRef.current) canvasRef.current?.classList.add('fading');
    setPage(target);
    setRunning(true);
  }, [count]);
  const next = useCallback(() => go(pageRef.current + 1), [go]);
  const prev = useCallback(() => go(pageRef.current - 1), [go]);

  const toggleFs = useCallback(() => {
    (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  }, []);

  useEffect(() => {
    let typed = '';
    let typedTimer: ReturnType<typeof setTimeout>;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key;
      if (/^\d$/.test(k)) { typed += k; clearTimeout(typedTimer); typedTimer = setTimeout(() => (typed = ''), 1500); return; }
      if (k === 'Enter' && typed) { go(Number(typed)); typed = ''; return; }
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'n', 'Enter'].includes(k)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p'].includes(k)) { e.preventDefault(); prev(); }
      else if (k === 'Home') go(1);
      else if (k === 'End') go(count);
      else if (k === 'f' || k === 'F') toggleFs();
      else if (k === 'g' || k === 'G') setGrid((g) => !g);
      else if (k === 'b' || k === 'B' || k === '.') setBlack((b) => !b);
      else if (k === 't' || k === 'T') { setElapsed(0); setRunning(false); }
      else if (k === '?') setHelp((h) => !h);
      else if (k === 'Escape') { setGrid(false); setHelp(false); setBlack(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, go, count, toggleFs]);

  /* ---------------------------------------------------------- touch swipe */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let x0 = 0, y0 = 0;
    const start = (e: TouchEvent) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    const end = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); };
  }, [next, prev]);

  /* ---------------------------------------------------------- idle chrome, fullscreen state, timer */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 2500); };
    const onFs = () => setFs(!!document.fullscreenElement);
    window.addEventListener('mousemove', wake);
    window.addEventListener('touchstart', wake);
    document.addEventListener('fullscreenchange', onFs);
    wake();
    return () => { clearTimeout(t); window.removeEventListener('mousemove', wake); window.removeEventListener('touchstart', wake); document.removeEventListener('fullscreenchange', onFs); };
  }, []);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  /* ---------------------------------------------------------- thumbnails for the grid */
  useEffect(() => {
    if (!grid || !docRef.current) return;
    let cancelled = false;
    (async () => {
      for (let n = 1; n <= count; n++) {
        if (cancelled) return;
        if (thumbs[n]) continue;
        const pg = await docRef.current!.getPage(n);
        const vp = pg.getViewport({ scale: 360 / pg.getViewport({ scale: 1 }).width });
        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        await pg.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
        const url = c.toDataURL('image/jpeg', 0.75);
        if (!cancelled) setThumbs((t) => ({ ...t, [n]: url }));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, count]);

  const pdfDownload = pdfUrl ? pdfUrl + (pdfUrl.includes('?') ? '&' : '?') + 'download=1' : '';
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const chromeHidden = idle && phase.kind === 'ready' && !grid && !help;

  return (
    <div className="presenter" data-idle={chromeHidden} role="application" aria-roledescription="presentation" aria-label={title}>
      <div className="presenter-top">
        <Link href={back} aria-label="Exit presentation"><Icon name="arrow-left" /> Exit</Link>
        <span className="title">{title}</span>
        <span style={{ display: 'flex', gap: 8 }}>
          {deckHref && <Link href={deckHref}>Interactive</Link>}
          {pdfUrl && <a href={pdfDownload} aria-label="Download PDF"><Icon name="download" /> PDF</a>}
          {pptxUrl && <a href={pptxUrl} aria-label="Download PowerPoint"><Icon name="download" /> PPTX</a>}
        </span>
      </div>

      <div className="presenter-stage" ref={stageRef}>
        {phase.kind === 'loading' && (
          <div className="presenter-state" role="status">
            <div className="spinner" />
            <p>Preparing slides…</p>
            <div className="loadbar" aria-hidden="true"><span style={{ width: `${Math.round(phase.progress * 100)}%` }} /></div>
          </div>
        )}
        {phase.kind === 'error' && (
          <div className="presenter-state" role="alert">
            <h1>Slides unavailable</h1>
            <p>{phase.message} The original files are still available below.</p>
            <div className="actions">
              {deckHref && <a href={deckHref}>Interactive deck</a>}
              {pdfUrl && <a href={pdfDownload}>Download PDF</a>}
              {pptxUrl && <a href={pptxUrl}>Download PowerPoint</a>}
              <a className="ghost" href={back}>Back to lecture</a>
            </div>
          </div>
        )}
        {phase.kind === 'ready' && (
          <>
            <button className="presenter-hit prev" aria-label="Previous slide" onClick={prev} tabIndex={-1} />
            <canvas ref={canvasRef} aria-label={`Slide ${page} of ${count}`} role="img" style={{ visibility: black ? 'hidden' : 'visible' }} />
            <button className="presenter-hit next" aria-label="Next slide" onClick={next} tabIndex={-1} />
            <p className="visually-hidden" aria-live="polite">Slide {page} of {count}</p>
          </>
        )}
      </div>

      {phase.kind === 'ready' && (
        <>
          <div className="presenter-bar">
            <button onClick={prev} disabled={page <= 1} aria-label="Previous slide (←)"><Icon name="chevronLeft" /></button>
            <span className="presenter-count">
              <input aria-label="Go to slide" inputMode="numeric" value={page} onChange={(e) => { const n = Number(e.target.value); if (n) go(n); }} onFocus={(e) => e.target.select()} /> / {count}
            </span>
            <button onClick={next} disabled={page >= count} aria-label="Next slide (→)"><Icon name="chevronRight" /></button>
            <span className="presenter-sep" />
            <button onClick={() => setGrid((g) => !g)} aria-pressed={grid} aria-label="All slides (G)" title="All slides (G)"><Icon name="grid" /></button>
            <button className="hide-sm presenter-timer" onClick={() => setRunning((r) => !r)} onDoubleClick={() => { setElapsed(0); setRunning(false); }} title="Start / pause timer (double-click or T to reset)" aria-label="Talk timer"><Icon name="clock" /> {mmss}</button>
            <button className="hide-sm" onClick={() => setHelp((h) => !h)} aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts">?</button>
            <button onClick={toggleFs} aria-label={fs ? 'Exit full screen (F)' : 'Full screen (F)'} title="Full screen (F)"><Icon name={fs ? 'minimize' : 'maximize'} /></button>
          </div>
          <div className="presenter-progress" aria-hidden="true"><span style={{ width: `${(page / Math.max(1, count)) * 100}%` }} /></div>
        </>
      )}

      {grid && (
        <div className="presenter-grid" role="dialog" aria-label="All slides">
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
            <button key={n} aria-current={n === page} onClick={() => { go(n); setGrid(false); }}>
              {thumbs[n] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={thumbs[n]} alt="" /> : <div className="ph" />}
              <span>{String(n).padStart(2, '0')}</span>
            </button>
          ))}
        </div>
      )}

      {help && (
        <div className="presenter-help" role="dialog" aria-label="Keyboard shortcuts">
          <div><kbd>→</kbd><kbd>Space</kbd> next · <kbd>←</kbd> previous</div>
          <div><kbd>Home</kbd><kbd>End</kbd> first / last slide</div>
          <div><kbd>12</kbd><kbd>Enter</kbd> jump to slide 12</div>
          <div><kbd>F</kbd> full screen · <kbd>G</kbd> all slides</div>
          <div><kbd>B</kbd> black screen · <kbd>T</kbd> reset timer</div>
          <div><kbd>Esc</kbd> close · clicker &amp; swipe supported</div>
        </div>
      )}
    </div>
  );
}
