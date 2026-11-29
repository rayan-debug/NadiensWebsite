'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaSummary } from '@/lib/media-summary';
import { formatBytes } from '@/lib/format';
import { Icon } from '../Icon';
import { Modal, useToast } from './ui';

export type PickKind = 'image' | 'pdf' | 'presentation' | 'video' | 'document' | 'any';

const ACCEPT: Record<PickKind, string> = {
  image: '.jpg,.jpeg,.png,.webp,.avif',
  pdf: '.pdf',
  presentation: '.pptx,.ppt,.key',
  video: '.mp4,.webm,.mov',
  document: '.pdf,.docx,.doc',
  any: '.jpg,.jpeg,.png,.webp,.avif,.pdf,.pptx,.ppt,.key,.docx,.doc,.mp4,.webm,.mov',
};

let modePromise: Promise<'blob' | 'local'> | null = null;
const uploadMode = () => (modePromise ??= fetch('/api/admin/upload').then((r) => r.json()).then((d) => (d.mode === 'blob' ? 'blob' : 'local')).catch(() => { modePromise = null; return 'local' as const; }));

async function finishOrThrow(res: Response): Promise<MediaSummary> {
  let body: { media?: MediaSummary; error?: string } = {};
  try { body = await res.json(); } catch { /* not json */ }
  if (res.ok && body.media) return body.media;
  throw new Error(body.error || `Upload failed (${res.status}).`);
}

/**
 * Uploads one file with progress and resolves with the stored media item.
 * On Vercel the file goes straight from the browser to Vercel Blob (so large
 * PowerPoints and videos work); the server then checks and records it.
 */
export async function uploadFile(file: File, opts: { replaceId?: number; onProgress?: (p: number) => void } = {}): Promise<MediaSummary> {
  if ((await uploadMode()) === 'blob') {
    const { upload } = await import('@vercel/blob/client');
    const safe = file.name.replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-') || 'file';
    let blob;
    try {
      blob = await upload(`uploads/${safe}`, file, {
        access: 'public',
        handleUploadUrl: '/api/admin/upload/token',
        multipart: file.size > 50 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => opts.onProgress?.(Math.min(0.97, percentage / 100)),
      });
    } catch (e) {
      throw new Error((e as Error).message?.replace(/^Vercel Blob: /, '') || 'Upload failed.');
    }
    const res = await fetch('/api/admin/upload/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: blob.url, name: file.name, replaceId: opts.replaceId }) });
    const media = await finishOrThrow(res);
    opts.onProgress?.(1);
    return media;
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload');
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
    if (opts.replaceId) xhr.setRequestHeader('X-Replace-Id', String(opts.replaceId));
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let body: { media?: MediaSummary; error?: string } = {};
      try { body = JSON.parse(xhr.responseText); } catch { /* not json */ }
      if (xhr.status >= 200 && xhr.status < 300 && body.media) resolve(body.media);
      else reject(new Error(body.error || `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Network error — check the connection and try again.'));
    xhr.send(file);
  });
}

export function FileBadge({ m }: { m: Pick<MediaSummary, 'thumb' | 'ext' | 'kind'> }) {
  // eslint-disable-next-line @next/next/no-img-element
  return m.thumb ? <img src={m.thumb} alt="" /> : <span className="file-ic">{m.ext.toUpperCase()}</span>;
}

/** Library browser shared by the picker and the rich-text editor. */
export function MediaLibraryModal({ kind, onPick, onClose }: { kind: PickKind; onPick: (m: MediaSummary) => void; onClose: () => void }) {
  const [items, setItems] = useState<MediaSummary[] | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(() => {
      const k = kind === 'document' ? 'pdf,document' : kind;
      fetch(`/api/admin/media?kind=${k}&q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load the library.'))))
        .then((d) => setItems(d.items))
        .catch((e) => e.name !== 'AbortError' && setError(e.message));
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [kind, q]);
  return (
    <Modal title="Choose from the media library" onClose={onClose}>
      <div className="f" style={{ marginBottom: 14 }}><input type="search" placeholder="Search by title or file name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" /></div>
      {error && <div className="adm-note danger">{error}</div>}
      {!items && !error && <p className="empty">Loading…</p>}
      {items && items.length === 0 && <div className="empty"><b>Nothing here yet</b>Upload a file instead.</div>}
      {items && items.length > 0 && (
        <div className="media-grid">
          {items.map((m) => (
            <button key={m.id} type="button" className="media-tile" onClick={() => onPick(m)}>
              <span className="img">{/* eslint-disable-next-line @next/next/no-img-element */}{m.thumb ? <img src={m.thumb} alt="" loading="lazy" /> : m.ext.toUpperCase()}</span>
              <span className="cap"><b>{m.title || m.name}</b><small>{m.ext.toUpperCase()} · {formatBytes(m.size)}</small></span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

/**
 * Picks or uploads one file and stores its id in a hidden input called `name`,
 * so it submits with the surrounding form.
 */
export function MediaPicker({ name, kind, initial, label, help, onChange }: { name: string; kind: PickKind; initial: MediaSummary | null; label: string; help?: string; onChange?: (m: MediaSummary | null) => void }) {
  const [media, setMedia] = useState<MediaSummary | null>(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [library, setLibrary] = useState(false);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const set = useCallback((m: MediaSummary | null) => {
    setMedia(m);
    onChange?.(m);
    // Let the surrounding form know it changed (for unsaved-changes tracking).
    requestAnimationFrame(() => hiddenRef.current?.dispatchEvent(new Event('input', { bubbles: true })));
  }, [onChange]);

  const upload = async (file: File, replaceId?: number) => {
    setProgress(0);
    try {
      const m = await uploadFile(file, { replaceId, onProgress: setProgress });
      set(m);
      toast(replaceId ? 'File replaced everywhere it is used.' : 'Uploaded.');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const replaceRef = useRef<HTMLInputElement>(null);

  return (
    <div className="f">
      <span className="lbl">{label}</span>
      <div
        className="mp"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}
        style={over ? { borderColor: 'var(--a-accent)', background: '#f4ece6' } : undefined}
      >
        <input type="hidden" name={name} value={media?.id ?? ''} ref={hiddenRef} />
        {media ? (
          <div className="mp-preview">
            <FileBadge m={media} />
            <div className="meta">
              <b title={media.name}>{media.title || media.name}</b>
              <small>{media.ext.toUpperCase()} · {formatBytes(media.size)}{media.width ? ` · ${media.width}×${media.height}` : ''}</small><br />
              <a href={media.url} target="_blank" rel="noopener" style={{ fontSize: 12.5, color: 'var(--a-accent)' }}>Open</a>
            </div>
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--a-muted)' }}>No file yet — drop one here, upload, or choose from the library.</p>
        )}
        {progress !== null && <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress * 100}%` }} /></div>}
        <div className="mp-actions">
          <button type="button" className="adm-btn ghost sm" onClick={() => fileRef.current?.click()} disabled={progress !== null}><Icon name="download" style={{ transform: 'rotate(180deg)' }} /> Upload</button>
          <button type="button" className="adm-btn ghost sm" onClick={() => setLibrary(true)}>Library</button>
          {media && <button type="button" className="adm-btn ghost sm" onClick={() => replaceRef.current?.click()} title="Upload a new version; every page using this file updates">Replace file</button>}
          {media && <button type="button" className="adm-btn ghost sm" onClick={() => set(null)}>Remove</button>}
        </div>
        <input ref={fileRef} type="file" accept={ACCEPT[kind]} hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <input ref={replaceRef} type="file" accept={ACCEPT[kind]} hidden onChange={(e) => e.target.files?.[0] && media && upload(e.target.files[0], media.id)} />
      </div>
      {help && <span className="help">{help}</span>}
      {library && <MediaLibraryModal kind={kind} onClose={() => setLibrary(false)} onPick={(m) => { set(m); setLibrary(false); }} />}
    </div>
  );
}
