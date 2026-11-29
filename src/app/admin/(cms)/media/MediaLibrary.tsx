'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MediaSummary } from '@/lib/media-summary';
import { formatBytes } from '@/lib/format';
import { uploadFile } from '@/components/admin/MediaPicker';
import { ConfirmButton, Modal, useToast } from '@/components/admin/ui';
import { EntityForm } from '@/components/admin/EntityForm';
import { deleteMediaAction, updateMediaMeta } from '../../actions';

type Item = MediaSummary & { usage: string[] };
const KINDS = [['all', 'All'], ['image', 'Images'], ['pdf', 'PDFs'], ['presentation', 'Presentations'], ['document', 'Documents'], ['video', 'Videos']];

export function MediaLibrary({ items, kind, q, totals }: { items: Item[]; kind: string; q: string; totals: { kind: string; n: number; s: number }[] }) {
  const [queue, setQueue] = useState<{ name: string; progress: number; error?: string }[]>([]);
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState<Item | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();
  const totalSize = totals.reduce((a, t) => a + (t.s ?? 0), 0);

  const uploadMany = async (files: FileList | File[]) => {
    const list = Array.from(files);
    setQueue(list.map((f) => ({ name: f.name, progress: 0 })));
    let ok = 0;
    for (let i = 0; i < list.length; i++) {
      try {
        await uploadFile(list[i], { onProgress: (p) => setQueue((q) => q.map((x, j) => (j === i ? { ...x, progress: p } : x))) });
        ok++;
        setQueue((q) => q.map((x, j) => (j === i ? { ...x, progress: 1 } : x)));
      } catch (e) {
        setQueue((q) => q.map((x, j) => (j === i ? { ...x, error: (e as Error).message } : x)));
      }
    }
    if (ok) toast(`${ok} file${ok > 1 ? 's' : ''} uploaded.`);
    router.refresh();
    setTimeout(() => setQueue((q) => q.filter((x) => x.error)), 2500);
  };

  const replace = async (file: File) => {
    if (!open) return;
    try { await uploadFile(file, { replaceId: open.id }); toast('Replaced — every page using it now shows the new version.'); setOpen(null); router.refresh(); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <>
      <div className="adm-head">
        <div><h1>Media library</h1><p>{items.length} files · {formatBytes(totalSize)} stored. Files are private until published content uses them.</p></div>
        <button className="adm-btn" onClick={() => inputRef.current?.click()}>Upload files</button>
      </div>
      <div className="drop" data-over={over} style={{ marginBottom: 18 }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); uploadMany(e.dataTransfer.files); }}>
        Drop images, PDFs, PowerPoint files or videos here — or <button type="button" className="adm-btn link" onClick={() => inputRef.current?.click()}>browse</button>.
        <div style={{ fontSize: 12.5, color: 'var(--a-muted)', marginTop: 4 }}>JPG · PNG · WebP · PDF · PPTX · DOCX · MP4 · WebM. Executable files and SVG are refused for security.</div>
        {queue.length > 0 && (
          <div style={{ display: 'grid', gap: 8, marginTop: 14, textAlign: 'left', maxWidth: 520, marginInline: 'auto' }}>
            {queue.map((x, i) => (
              <div key={i} style={{ fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{x.name}</span><span>{x.error ? '' : `${Math.round(x.progress * 100)}%`}</span></div>
                {x.error ? <div className="err" style={{ color: 'var(--a-danger)' }}>{x.error}</div> : <div className="progress"><span style={{ width: `${x.progress * 100}%` }} /></div>}
              </div>
            ))}
          </div>
        )}
      </div>
      <input ref={inputRef} type="file" multiple hidden onChange={(e) => e.target.files && uploadMany(e.target.files)} />
      <div className="adm-panel">
        <form className="adm-filters">
          {KINDS.map(([k, l]) => <a key={k} className="f" href={`?kind=${k}`} aria-current={kind === k}>{l}</a>)}
          <input type="search" name="q" defaultValue={q} placeholder="Search files" aria-label="Search files" />
          <input type="hidden" name="kind" value={kind} />
        </form>
        <div className="adm-panel-body">
          {items.length === 0 ? <div className="empty"><b>No files</b>Upload something to get started.</div> : (
            <div className="media-grid">
              {items.map((m) => (
                <button key={m.id} type="button" className="media-tile" onClick={() => setOpen(m)}>
                  <span className="img">{/* eslint-disable-next-line @next/next/no-img-element */}{m.thumb ? <img src={m.thumb} alt="" loading="lazy" /> : m.ext.toUpperCase()}</span>
                  <span className="cap"><b>{m.title || m.name}</b><small>{m.ext.toUpperCase()} · {formatBytes(m.size)} · {m.usage.length ? `used ${m.usage.length}×` : 'unused'}</small></span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {open && (
        <Modal title={open.title || open.name} onClose={() => setOpen(null)}>
          <div className="f-row c2" style={{ alignItems: 'start' }}>
            <div>
              {open.thumb
                ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={open.thumb.replace(/w\d+\.webp/, `w${Math.min(960, open.width ?? 960)}.webp`)} alt="" style={{ width: '100%', borderRadius: 8, background: '#efe8de' }} />
                : <div className="media-tile"><span className="img" style={{ aspectRatio: '4/3' }}>{open.ext.toUpperCase()}</span></div>}
              <dl className="kv" style={{ marginTop: 14 }}>
                <dt>File</dt><dd>{open.name}</dd>
                <dt>Size</dt><dd>{formatBytes(open.size)}{open.width ? ` · ${open.width}×${open.height}px` : ''}</dd>
                <dt>Access</dt><dd><span className={`pill ${open.visibility === 'public' ? 'published' : 'private'}`}>{open.visibility === 'public' ? 'Public' : 'Private'}</span></dd>
                <dt>Used in</dt><dd>{open.usage.length ? open.usage.join(', ') : 'Not used yet'}</dd>
              </dl>
            </div>
            <div style={{ display: 'grid', gap: 14 }}>
              <EntityForm action={updateMediaMeta} onSaved={() => router.refresh()}>
                <input type="hidden" name="id" value={open.id} />
                <div className="f"><label htmlFor="mt">Title</label><input id="mt" name="title" defaultValue={open.title} /></div>
                {open.kind === 'image' && <div className="f"><label htmlFor="ma">Alt text</label><textarea id="ma" name="alt" rows={2} defaultValue={open.alt} /><span className="help">Describe the image for screen readers and search engines.</span></div>}
                <div><button className="adm-btn">Save details</button></div>
              </EntityForm>
              <hr style={{ border: 0, borderTop: '1px solid var(--a-line)' }} />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="adm-btn ghost sm" href={open.url} target="_blank" rel="noopener">Open original</a>
                <button type="button" className="adm-btn ghost sm" onClick={() => replaceRef.current?.click()}>Replace file…</button>
                <input ref={replaceRef} type="file" hidden onChange={(e) => e.target.files?.[0] && replace(e.target.files[0])} />
                <ConfirmButton action={deleteMediaAction} fields={{ id: open.id, force: open.usage.length ? 1 : 0 }} label="Delete" title="Delete this file?"
                  message={open.usage.length ? <>This file is used in: <b>{open.usage.join(', ')}</b>. Deleting it will remove it from those pages.</> : 'The file will be permanently deleted.'} />
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
