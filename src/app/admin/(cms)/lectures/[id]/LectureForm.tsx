'use client';
import { useState } from 'react';
import type { Lecture } from '@/lib/types';
import type { MediaSummary } from '@/lib/media-summary';
import { EntityForm, Err, PublishBar } from '@/components/admin/EntityForm';
import { MediaPicker } from '@/components/admin/MediaPicker';
import { RichEditor } from '@/components/admin/RichEditor';
import { saveLecture } from '../../../actions';

export function LectureForm({ lecture: l, media, resources: initialResources, topics }: {
  lecture: Lecture | null; topics: string[];
  media: { cover: MediaSummary | null; pdf: MediaSummary | null; pptx: MediaSummary | null; video: MediaSummary | null };
  resources: { label: string; url: string }[];
}) {
  const [resources, setResources] = useState(initialResources);
  const [pdf, setPdf] = useState(media.pdf);
  const [pptx, setPptx] = useState(media.pptx);
  return (
    <EntityForm action={saveLecture} className="adm-edit">
      {l && <input type="hidden" name="id" value={l.id} />}
      <input type="hidden" name="resources" value={JSON.stringify(resources)} />
      <div style={{ display: 'grid', gap: 18 }}>
        <section className="adm-panel"><div className="adm-panel-body adm-form">
          <div className="f f-title"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={l?.title} placeholder="e.g. The Majora Code" required /><Err name="title" /></div>
          <div className="f"><label htmlFor="subtitle">Subtitle <span className="opt">(optional)</span></label><input id="subtitle" name="subtitle" defaultValue={l?.subtitle} /></div>
          <div className="f"><label htmlFor="summary">Short description</label><textarea id="summary" name="summary" rows={3} defaultValue={l?.summary} /><span className="help">Two or three sentences. Shown on cards and when the link is shared.</span></div>
          <div className="f"><span className="lbl">Full description <span className="opt">(optional)</span></span><RichEditor name="description_html" initial={l?.description_html ?? ''} placeholder="What the lecture covers, its format, key messages…" /></div>
        </div></section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Event</h2><p>Where and when it was delivered</p></div>
          <div className="adm-panel-body adm-form">
            <div className="f-row c2">
              <div className="f"><label htmlFor="event_name">Congress / event</label><input id="event_name" name="event_name" defaultValue={l?.event_name} placeholder="e.g. IMAG" /></div>
              <div className="f"><label htmlFor="location">Location</label><input id="location" name="location" defaultValue={l?.location} placeholder="City, country" /></div>
            </div>
            <div className="f-row c2">
              <div className="f"><label htmlFor="event_date">Date</label><input id="event_date" name="event_date" type="date" defaultValue={l?.event_date} /><Err name="event_date" /><span className="help">Used for sorting.</span></div>
              <div className="f"><label htmlFor="event_date_label">Date as shown <span className="opt">(optional)</span></label><input id="event_date_label" name="event_date_label" defaultValue={l?.event_date_label} placeholder="e.g. 27–28 November 2026" /></div>
            </div>
            <div className="f-row c3">
              <div className="f"><label htmlFor="duration">Duration</label><input id="duration" name="duration" defaultValue={l?.duration} placeholder="15 minutes" /></div>
              <div className="f"><label htmlFor="slide_count">Slides</label><input id="slide_count" name="slide_count" type="number" min={0} defaultValue={l?.slide_count ?? ''} /></div>
              <div className="f"><label htmlFor="audience">Audience</label><input id="audience" name="audience" defaultValue={l?.audience ?? 'Physicians'} /></div>
            </div>
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Slides &amp; files</h2><p>The original files are kept exactly as uploaded</p></div>
          <div className="adm-panel-body adm-form">
            <MediaPicker name="cover_media_id" kind="image" label="Cover image" initial={media.cover} help="A 16:9 image works best — usually the title slide." />
            <div className="f-row c2">
              <MediaPicker name="pdf_media_id" kind="pdf" label="Slides (PDF)" initial={media.pdf} onChange={setPdf} help="Used by presentation mode. Export from PowerPoint: File → Export → PDF." />
              <MediaPicker name="pptx_media_id" kind="presentation" label="Original PowerPoint" initial={media.pptx} onChange={setPptx} help="Offered as a download." />
            </div>
            {pptx && !pdf && <div className="adm-note info">No PDF yet. When you save, the server will try to make one from the PowerPoint automatically{l?.conversion_status === 'unavailable' ? ' — last time this was not possible on this server, so please upload a PDF' : ''}.</div>}
            {l?.conversion_status === 'converting' && <div className="adm-note">Converting the PowerPoint to PDF… refresh in a minute.</div>}
            <div className="f"><label htmlFor="deck_url">Interactive deck link <span className="opt">(optional)</span></label><input id="deck_url" name="deck_url" defaultValue={l?.deck_url} placeholder="/decks/… or https://…" /><Err name="deck_url" /><span className="help">A browser-based (HTML) version of the lecture, if you have one.</span></div>
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Recording &amp; resources</h2></div>
          <div className="adm-panel-body adm-form">
            <div className="f"><label htmlFor="video_url">Video link <span className="opt">(YouTube or Vimeo)</span></label><input id="video_url" name="video_url" defaultValue={l?.video_url} placeholder="https://www.youtube.com/watch?v=…" /><Err name="video_url" /></div>
            <MediaPicker name="video_media_id" kind="video" label="…or upload a video file" initial={media.video} help="MP4, up to 800 MB. A YouTube/Vimeo link is usually faster for visitors." />
            <div className="f">
              <span className="lbl">Related resources</span>
              <div className="items">
                {resources.map((r, i) => (
                  <div key={i} className="f-row c2" style={{ gridTemplateColumns: '1fr 1.4fr auto', alignItems: 'end' }}>
                    <div className="f"><input aria-label="Label" value={r.label} placeholder="Label, e.g. Bibliography" onChange={(e) => setResources(resources.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} /></div>
                    <div className="f"><input aria-label="Link" value={r.url} placeholder="https://…" onChange={(e) => setResources(resources.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} /></div>
                    <button type="button" className="adm-btn ghost sm" onClick={() => setResources(resources.filter((_, j) => j !== i))}>Remove</button>
                  </div>
                ))}
                <button type="button" className="adm-btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => setResources([...resources, { label: '', url: '' }])}>+ Add resource</button>
              </div>
            </div>
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Search &amp; sharing</h2><p>Optional — sensible defaults are used</p></div>
          <div className="adm-panel-body adm-form">
            <div className="f"><label htmlFor="slug">Web address</label><input id="slug" name="slug" defaultValue={l?.slug} placeholder="generated from the title" /><span className="help">/lectures/<b>{l?.slug || 'your-title'}</b></span></div>
            <div className="f"><label htmlFor="seo_title">Search title</label><input id="seo_title" name="seo_title" defaultValue={l?.seo_title} maxLength={120} /></div>
            <div className="f"><label htmlFor="seo_description">Search description</label><textarea id="seo_description" name="seo_description" rows={2} defaultValue={l?.seo_description} maxLength={300} /></div>
          </div>
        </section>
      </div>

      <aside style={{ display: 'grid', gap: 18 }}>
        <PublishBar status={l?.status ?? null} previewHref={l ? `/lectures/${l.slug}` : null} presentHref={l && (media.pdf || l.deck_url) ? `/present/${l.slug}${l.deck_url ? '?mode=deck' : ''}` : null} />
        <section className="adm-panel"><div className="adm-panel-body adm-form">
          <div className="f"><label htmlFor="topic">Topic</label><input id="topic" name="topic" list="topics" defaultValue={l?.topic} placeholder="e.g. Injectables" /><datalist id="topics">{topics.map((t) => <option key={t} value={t} />)}</datalist><span className="help">Used for the topic filter.</span></div>
          <div className="f"><label htmlFor="tags">Tags</label><input id="tags" name="tags" defaultValue={l?.tags} placeholder="Comma separated" /></div>
          <label className="check"><input type="checkbox" name="featured" defaultChecked={!!l?.featured} /><span>Feature on the homepage<small>The two most recent featured lectures are shown.</small></span></label>
        </div></section>
      </aside>
    </EntityForm>
  );
}
