'use client';
import { useEffect, useRef, useState } from 'react';
import type { Article } from '@/lib/types';
import type { MediaSummary } from '@/lib/media-summary';
import { EntityForm, Err, PublishBar } from '@/components/admin/EntityForm';
import { MediaPicker } from '@/components/admin/MediaPicker';
import { RichEditor } from '@/components/admin/RichEditor';
import { autosaveArticle, discardAutosave, saveArticle } from '../../../actions';
import { relativeTime } from '@/lib/format';

const AUTOSAVE_FIELDS = ['title', 'subtitle', 'excerpt', 'body_html', 'category', 'tags'];

export function ArticleForm({ article: a, cover, categories, defaultAuthor, autosave, autosavedAt }: {
  article: Article | null; cover: MediaSummary | null; categories: string[]; defaultAuthor: string;
  autosave: Record<string, string> | null; autosavedAt: string | null;
}) {
  // When restoring, remount the form with the autosaved values.
  const [restored, setRestored] = useState<Record<string, string> | null>(null);
  const [key, setKey] = useState(0);
  const v = { ...a, ...(restored ?? {}) } as Partial<Article> & Record<string, unknown>;
  const formWrap = useRef<HTMLDivElement>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const dirtySince = useRef<number | null>(null);

  // Autosave every 15 s while there are unsaved edits (existing articles only).
  useEffect(() => {
    if (!a) return;
    const form = formWrap.current?.querySelector('form');
    if (!form) return;
    const mark = () => { dirtySince.current ??= Date.now(); };
    form.addEventListener('input', mark);
    const id = setInterval(async () => {
      if (!dirtySince.current) return;
      const fd = new FormData(form);
      const data: Record<string, string> = {};
      AUTOSAVE_FIELDS.forEach((k) => (data[k] = String(fd.get(k) ?? '')));
      dirtySince.current = null;
      const r = await autosaveArticle(a.id, data);
      if (r.ok) setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 15000);
    return () => { clearInterval(id); form.removeEventListener('input', mark); };
  }, [a, key]);

  return (
    <div ref={formWrap}>
      {autosave && !restored && (
        <div className="adm-note" style={{ marginBottom: 18, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ flex: 1 }}>There are unsaved changes from {autosavedAt ? relativeTime(autosavedAt) : 'earlier'} that are newer than this version.</span>
          <button type="button" className="adm-btn sm" onClick={() => { setRestored(autosave); setKey((k) => k + 1); }}>Restore them</button>
          <form action={discardAutosave}><input type="hidden" name="id" value={a!.id} /><button className="adm-btn ghost sm">Discard</button></form>
        </div>
      )}
      <EntityForm key={key} action={saveArticle} className="adm-edit" onSaved={() => { dirtySince.current = null; }}>
        {a && <input type="hidden" name="id" value={a.id} />}
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="adm-panel"><div className="adm-panel-body adm-form">
            <div className="f f-title"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={v.title as string} required /><Err name="title" /></div>
            <div className="f"><label htmlFor="subtitle">Subtitle <span className="opt">(optional)</span></label><input id="subtitle" name="subtitle" defaultValue={v.subtitle as string} /></div>
            <div className="f">
              <span className="lbl">Article</span>
              <RichEditor name="body_html" initial={(v.body_html as string) ?? ''} placeholder="Start with a short opening paragraph…" />
              <Err name="body_html" />
              <span className="help">Use headings (H2, H3) to structure longer pieces; images, quotes, tables and YouTube videos are in the toolbar.</span>
            </div>
            <div className="f"><label htmlFor="excerpt">Excerpt</label><textarea id="excerpt" name="excerpt" rows={3} defaultValue={v.excerpt as string} /><span className="help">Shown on cards and in search results. Leave empty to use the opening lines.</span></div>
          </div></section>
          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Search &amp; sharing</h2><p>How the article looks on Google, LinkedIn and WhatsApp</p></div>
            <div className="adm-panel-body adm-form">
              <div className="f"><label htmlFor="slug">Web address</label><input id="slug" name="slug" defaultValue={v.slug as string} placeholder="generated from the title" /><span className="help">/articles/<b>{(v.slug as string) || 'your-title'}</b></span></div>
              <div className="f"><label htmlFor="seo_title">Search title <span className="opt">(defaults to the title)</span></label><input id="seo_title" name="seo_title" defaultValue={v.seo_title as string} maxLength={120} /></div>
              <div className="f"><label htmlFor="seo_description">Search description <span className="opt">(defaults to the excerpt)</span></label><textarea id="seo_description" name="seo_description" rows={2} defaultValue={v.seo_description as string} maxLength={300} /></div>
            </div>
          </section>
        </div>
        <aside style={{ display: 'grid', gap: 18 }}>
          <PublishBar status={a?.status ?? null} previewHref={a ? `/articles/${a.slug}` : null} extra={a ? <p style={{ fontSize: 12, color: 'var(--a-muted)' }}>{savedAt ? `Autosaved at ${savedAt}.` : 'Autosaves every 15 seconds while you write.'}</p> : <p style={{ fontSize: 12, color: 'var(--a-muted)' }}>Save once to switch on autosave.</p>} />
          <section className="adm-panel"><div className="adm-panel-body adm-form">
            <MediaPicker name="cover_media_id" kind="image" label="Featured image" initial={cover} />
            <div className="f"><label htmlFor="cover_caption">Image caption</label><input id="cover_caption" name="cover_caption" defaultValue={v.cover_caption as string} /></div>
            <div className="f"><label htmlFor="category">Category</label><input id="category" name="category" list="cats" defaultValue={v.category as string} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
            <div className="f"><label htmlFor="tags">Tags</label><input id="tags" name="tags" defaultValue={v.tags as string} placeholder="Comma separated" /></div>
            <div className="f"><label htmlFor="author">Author</label><input id="author" name="author" defaultValue={(v.author as string) || defaultAuthor} /></div>
            <div className="f"><label htmlFor="published_at">Publication date</label><input id="published_at" name="published_at" type="date" defaultValue={(v.published_at as string | null)?.slice(0, 10) ?? ''} /><span className="help">Leave empty to use the day you publish.</span></div>
            <label className="check"><input type="checkbox" name="featured" defaultChecked={!!v.featured} /><span>Featured</span></label>
            <label className="check"><input type="checkbox" name="is_sample" defaultChecked={!!v.is_sample} /><span>Sample content<small>Shows a “pending review” note publicly. Untick once you have approved the text.</small></span></label>
          </div></section>
        </aside>
      </EntityForm>
    </div>
  );
}
