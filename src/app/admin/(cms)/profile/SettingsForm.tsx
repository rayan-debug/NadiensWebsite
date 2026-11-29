'use client';
import { useState } from 'react';
import type { SiteSettings, SocialLink } from '@/lib/types';
import type { MediaSummary } from '@/lib/media-summary';
import { EntityForm, Err, useFormCtx } from '@/components/admin/EntityForm';
import { MediaLibraryModal, MediaPicker } from '@/components/admin/MediaPicker';
import { RichEditor } from '@/components/admin/RichEditor';
import { saveProfileSettings } from '../../actions';

function SaveRow() {
  const { pending, dirty } = useFormCtx();
  return (
    <div className="savebar" style={{ position: 'sticky', bottom: 0, background: 'var(--a-bg)', padding: '12px 0', zIndex: 3 }}>
      <span className={`state ${dirty ? 'dirty' : ''}`}>{pending ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}</span>
      <a className="adm-btn ghost" href="/" target="_blank" rel="noopener">View website</a>
      <button className="adm-btn accent" disabled={pending}>Save profile</button>
    </div>
  );
}

export function SettingsForm({ s, media, gallery: initialGallery }: { s: SiteSettings; media: Record<'portrait' | 'hero' | 'about' | 'speaking' | 'og', MediaSummary | null>; gallery: MediaSummary[] }) {
  const [socials, setSocials] = useState<SocialLink[]>(s.socials);
  const [gallery, setGallery] = useState<MediaSummary[]>(initialGallery);
  const [pick, setPick] = useState(false);
  return (
    <EntityForm action={saveProfileSettings}>
      <input type="hidden" name="socials" value={JSON.stringify(socials)} />
      <input type="hidden" name="galleryMediaIds" value={gallery.map((g) => g.id).join(',')} />

      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Identity</h2></div>
        <div className="adm-panel-body adm-form">
          <div className="f-row c3" style={{ gridTemplateColumns: '120px 1fr 140px' }}>
            <div className="f"><label htmlFor="honorific">Prefix</label><input id="honorific" name="honorific" defaultValue={s.honorific} /></div>
            <div className="f"><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" defaultValue={s.fullName} required /><Err name="fullName" /></div>
            <div className="f"><label htmlFor="postNominals">Post-nominals</label><input id="postNominals" name="postNominals" defaultValue={s.postNominals} /></div>
          </div>
          <div className="f-row c2">
            <div className="f"><label htmlFor="title">Professional title</label><input id="title" name="title" defaultValue={s.title} /></div>
            <div className="f"><label htmlFor="specialty">Specialisation</label><input id="specialty" name="specialty" defaultValue={s.specialty} /></div>
          </div>
          <div className="f"><label htmlFor="intro">Short introduction</label><textarea id="intro" name="intro" rows={3} defaultValue={s.intro} /><span className="help">Shown on the homepage under your name.</span></div>
          <div className="f"><span className="lbl">Biography</span><RichEditor name="bioHtml" initial={s.bioHtml} compact /></div>
        </div>
      </section>

      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Philosophy</h2><p>The dark band on the homepage</p></div>
        <div className="adm-panel-body adm-form">
          <div className="f"><label htmlFor="philosophy">Principles <span className="opt">(one per line)</span></label><textarea id="philosophy" name="philosophy" rows={4} defaultValue={s.philosophy.join('\n')} /><span className="help">Lines starting with “I …” get an italic accent on the second word.</span></div>
          <div className="f"><label htmlFor="philosophyQuote">Quote</label><textarea id="philosophyQuote" name="philosophyQuote" rows={2} defaultValue={s.philosophyQuote} /></div>
          <div className="f"><label htmlFor="philosophySource">Quote source</label><input id="philosophySource" name="philosophySource" defaultValue={s.philosophySource} /></div>
          <div className="f"><label htmlFor="tagline">Tagline</label><input id="tagline" name="tagline" defaultValue={s.tagline} /></div>
        </div>
      </section>

      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Photography</h2><p>Use professional photographs you have the rights to</p></div>
        <div className="adm-panel-body adm-form">
          <div className="f-row c2">
            <MediaPicker name="heroMediaId" kind="image" label="Homepage hero" initial={media.hero} help="Portrait orientation (4:5) works best." />
            <MediaPicker name="portraitMediaId" kind="image" label="Portrait" initial={media.portrait} help="Used beside articles and in search results." />
            <MediaPicker name="aboutMediaId" kind="image" label="Profile page photo" initial={media.about} />
            <MediaPicker name="speakingMediaId" kind="image" label="Speaking photo" initial={media.speaking} help="Shown beside your congress engagements." />
          </div>
          <div className="f">
            <span className="lbl">“In practice” gallery <span className="opt">(4 images, links to Instagram)</span></span>
            <div className="mp">
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {gallery.map((g, i) => (
                  <div key={g.id} style={{ position: 'relative' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.thumb ?? ''} alt="" style={{ width: 90, height: 120, objectFit: 'cover', borderRadius: 6 }} />
                    <button type="button" className="adm-btn ghost sm" style={{ position: 'absolute', top: 4, right: 4, height: 24, padding: '0 6px' }} onClick={() => setGallery(gallery.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
                  </div>
                ))}
              </div>
              <div className="mp-actions"><button type="button" className="adm-btn ghost sm" onClick={() => setPick(true)} disabled={gallery.length >= 8}>+ Add image</button></div>
            </div>
            {pick && <MediaLibraryModal kind="image" onClose={() => setPick(false)} onPick={(m) => { setGallery([...gallery, m]); setPick(false); }} />}
          </div>
        </div>
      </section>

      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Contact &amp; social</h2></div>
        <div className="adm-panel-body adm-form">
          <div className="f-row c2">
            <div className="f"><label htmlFor="email">Professional email</label><input id="email" name="email" type="email" defaultValue={s.email} /><Err name="email" /></div>
            <div className="f"><label htmlFor="speakingEmail">Speaking inquiries email</label><input id="speakingEmail" name="speakingEmail" type="email" defaultValue={s.speakingEmail} /></div>
          </div>
          <div className="f-row c3">
            <div className="f"><label htmlFor="clinic">Clinic affiliation</label><input id="clinic" name="clinic" defaultValue={s.clinic} /></div>
            <div className="f"><label htmlFor="clinicUrl">Clinic website</label><input id="clinicUrl" name="clinicUrl" defaultValue={s.clinicUrl} placeholder="https://…" /></div>
            <div className="f"><label htmlFor="location">Location</label><input id="location" name="location" defaultValue={s.location} /></div>
          </div>
          <div className="f">
            <span className="lbl">Social profiles</span>
            <div className="items">
              {socials.map((x, i) => (
                <div key={i} className="f-row" style={{ gridTemplateColumns: '140px 1fr 1.4fr auto', alignItems: 'end' }}>
                  <div className="f"><input aria-label="Platform" value={x.label} placeholder="Instagram" onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, label: e.target.value } : y))} /></div>
                  <div className="f"><input aria-label="Handle" value={x.handle} placeholder="@handle" onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, handle: e.target.value } : y))} /></div>
                  <div className="f"><input aria-label="Link" value={x.url} placeholder="https://…" onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, url: e.target.value } : y))} /></div>
                  <button type="button" className="adm-btn ghost sm" onClick={() => setSocials(socials.filter((_, j) => j !== i))}>Remove</button>
                </div>
              ))}
              <button type="button" className="adm-btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => setSocials([...socials, { label: '', handle: '', url: '' }])}>+ Add profile (LinkedIn, ResearchGate…)</button>
            </div>
          </div>
        </div>
      </section>

      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Search, sharing &amp; disclaimer</h2></div>
        <div className="adm-panel-body adm-form">
          <div className="f"><label htmlFor="seoTitle">Homepage search title</label><input id="seoTitle" name="seoTitle" defaultValue={s.seoTitle} maxLength={120} /></div>
          <div className="f"><label htmlFor="seoDescription">Homepage search description</label><textarea id="seoDescription" name="seoDescription" rows={2} defaultValue={s.seoDescription} maxLength={300} /></div>
          <MediaPicker name="ogMediaId" kind="image" label="Default sharing image" initial={media.og} help="Used when a page has no image of its own." />
          <div className="f"><label htmlFor="medicalDisclaimer">Medical disclaimer</label><textarea id="medicalDisclaimer" name="medicalDisclaimer" rows={3} defaultValue={s.medicalDisclaimer} /></div>
          <label className="check"><input type="checkbox" name="sampleBanner" defaultChecked={s.sampleBanner} /><span>Show the “preview draft” banner while sample content is published</span></label>
        </div>
      </section>
      <SaveRow />
    </EntityForm>
  );
}
