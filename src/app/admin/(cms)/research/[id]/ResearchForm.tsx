'use client';
import type { Research } from '@/lib/types';
import { RESEARCH_KINDS } from '@/lib/types';
import type { MediaSummary } from '@/lib/media-summary';
import { EntityForm, Err, PublishBar } from '@/components/admin/EntityForm';
import { MediaPicker } from '@/components/admin/MediaPicker';
import { saveResearch } from '../../../actions';

export function ResearchForm({ r, pdf }: { r: Research | null; pdf: MediaSummary | null }) {
  return (
    <EntityForm action={saveResearch} className="adm-edit">
      {r && <input type="hidden" name="id" value={r.id} />}
      <section className="adm-panel"><div className="adm-panel-body adm-form">
        <div className="f-row c2">
          <div className="f"><label htmlFor="kind">Type</label><select id="kind" name="kind" defaultValue={r?.kind ?? 'publication'}>{RESEARCH_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select><Err name="kind" /></div>
          <div className="f"><label htmlFor="date_label">Date as shown</label><input id="date_label" name="date_label" defaultValue={r?.date_label} placeholder="e.g. March 2026" /></div>
        </div>
        <div className="f f-title"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={r?.title} required /><Err name="title" /></div>
        <div className="f"><label htmlFor="venue">Journal, congress or institution</label><input id="venue" name="venue" defaultValue={r?.venue} /></div>
        <div className="f"><label htmlFor="authors">Authors</label><input id="authors" name="authors" defaultValue={r?.authors} placeholder="Kabboura N, …" /></div>
        <div className="f-row c2">
          <div className="f"><label htmlFor="doi">DOI <span className="opt">(optional)</span></label><input id="doi" name="doi" defaultValue={r?.doi} placeholder="10.1000/xyz123" /></div>
          <div className="f"><label htmlFor="url">External link <span className="opt">(optional)</span></label><input id="url" name="url" defaultValue={r?.url} placeholder="https://…" /><Err name="url" /></div>
        </div>
        <div className="f"><label htmlFor="abstract">Abstract or description</label><textarea id="abstract" name="abstract" rows={6} defaultValue={r?.abstract} /></div>
        <MediaPicker name="pdf_media_id" kind="document" label="PDF attachment" initial={pdf} help="Only upload documents you have the right to share publicly." />
      </div></section>
      <aside style={{ display: 'grid', gap: 18 }}>
        <PublishBar status={r?.status ?? null} previewHref={r ? '/research' : null} />
        <section className="adm-panel"><div className="adm-panel-body f">
          <label htmlFor="sort_date">Sort date</label><input id="sort_date" name="sort_date" type="date" defaultValue={r?.sort_date} /><span className="help">Newest entries appear first.</span>
        </div></section>
      </aside>
    </EntityForm>
  );
}
