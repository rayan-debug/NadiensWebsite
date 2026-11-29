'use client';
import type { Question } from '@/lib/types';
import { EntityForm, Err, PublishBar } from '@/components/admin/EntityForm';
import { RichEditor } from '@/components/admin/RichEditor';
import { saveQuestion } from '../../../actions';

type Opt = { id: number; title: string };

export function QuestionForm({ q, categories, articles, lectures, relArticles, relLectures }: { q: Question | null; categories: string[]; articles: Opt[]; lectures: Opt[]; relArticles: number[]; relLectures: number[] }) {
  return (
    <EntityForm action={saveQuestion} className="adm-edit">
      {q && <input type="hidden" name="id" value={q.id} />}
      <div style={{ display: 'grid', gap: 18 }}>
        <section className="adm-panel"><div className="adm-panel-body adm-form">
          <div className="f f-title"><label htmlFor="question">Question</label><input id="question" name="question" defaultValue={q?.question} placeholder="Phrase it the way patients ask it" required /><Err name="question" /></div>
          <div className="f"><span className="lbl">Answer</span><RichEditor name="answer_html" initial={q?.answer_html ?? ''} compact placeholder="A clear, educational answer…" /><Err name="answer_html" /><span className="help">The public page automatically adds the medical disclaimer below every answer.</span></div>
        </div></section>
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Related reading</h2><p>Shown under the answer</p></div>
          <div className="adm-panel-body f-row c2">
            <div className="f"><span className="lbl">Articles</span>{articles.length ? articles.map((a) => <label key={a.id} className="check"><input type="checkbox" name="related_article_ids" value={a.id} defaultChecked={relArticles.includes(a.id)} /><span>{a.title}</span></label>) : <span className="help">No articles yet.</span>}</div>
            <div className="f"><span className="lbl">Lectures</span>{lectures.map((l) => <label key={l.id} className="check"><input type="checkbox" name="related_lecture_ids" value={l.id} defaultChecked={relLectures.includes(l.id)} /><span>{l.title}</span></label>)}</div>
          </div>
        </section>
      </div>
      <aside style={{ display: 'grid', gap: 18 }}>
        <PublishBar status={q?.status ?? null} previewHref={q ? `/questions/${q.slug}` : null} />
        <section className="adm-panel"><div className="adm-panel-body adm-form">
          <div className="f"><label htmlFor="category">Category</label><input id="category" name="category" list="qcats" defaultValue={q?.category} /><datalist id="qcats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div className="f"><label htmlFor="tags">Tags</label><input id="tags" name="tags" defaultValue={q?.tags} placeholder="Comma separated" /></div>
          <div className="f"><label htmlFor="sort_order">Order</label><input id="sort_order" name="sort_order" type="number" defaultValue={q?.sort_order ?? 0} /><span className="help">Lower numbers appear first.</span></div>
          <div className="f"><label htmlFor="slug">Web address</label><input id="slug" name="slug" defaultValue={q?.slug} placeholder="generated from the question" /></div>
          <label className="check"><input type="checkbox" name="featured" defaultChecked={!!q?.featured} /><span>Feature on the homepage</span></label>
          <label className="check"><input type="checkbox" name="is_sample" defaultChecked={!!q?.is_sample} /><span>Sample content<small>Shows a “pending review” note publicly.</small></span></label>
        </div></section>
      </aside>
    </EntityForm>
  );
}
