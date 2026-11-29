'use client';
import { useState } from 'react';
import type { ProfileItem } from '@/lib/types';
import { EntityForm, Err } from '@/components/admin/EntityForm';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteProfileItem, moveProfileItem, saveProfileItem } from '../../actions';

function ItemFields({ item, section }: { item: Partial<ProfileItem>; section: string }) {
  const short = section === 'language' || section === 'license';
  return (
    <>
      {item.id && <input type="hidden" name="id" value={item.id} />}
      <input type="hidden" name="section" value={section} />
      <div className="f-row c2">
        <div className="f"><label>{section === 'language' ? 'Language' : 'Title'}</label><input name="title" defaultValue={item.title} required /><Err name="title" /></div>
        <div className="f"><label>{section === 'language' ? 'Level' : 'Period / date'}</label><input name="period" defaultValue={item.period} placeholder={section === 'language' ? 'Fluent' : 'e.g. 2019 – 2022'} /></div>
      </div>
      {!short || section === 'license' ? (
        <div className="f-row c2">
          <div className="f"><label>{section === 'license' ? 'Abbreviation' : 'Organisation'}</label><input name="organization" defaultValue={item.organization} /></div>
          {!short && <div className="f"><label>Location</label><input name="location" defaultValue={item.location} /></div>}
        </div>
      ) : null}
      {!short && <div className="f"><label>Description <span className="opt">(optional)</span></label><textarea name="description" rows={3} defaultValue={item.description} /></div>}
      {!short && <div className="f"><label>Link <span className="opt">(optional)</span></label><input name="url" defaultValue={item.url} placeholder="https://…" /></div>}
      <input type="hidden" name="visible_present" value="1" />
      <label className="check"><input type="checkbox" name="visible" defaultChecked={item.visible !== 0} /><span>Show on the website</span></label>
    </>
  );
}

export function ProfileItems({ section, items }: { section: { key: string; label: string; hint: string }; items: ProfileItem[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <section className="adm-panel">
      <div className="adm-panel-head"><div><h2>{section.label}</h2><p>{section.hint}</p></div><button type="button" className="adm-btn ghost sm" onClick={() => setAdding((a) => !a)}>{adding ? 'Cancel' : '+ Add'}</button></div>
      <div className="adm-panel-body items">
        {adding && (
          <div className="item-row" style={{ padding: 14 }}>
            <EntityForm action={saveProfileItem} onSaved={() => setAdding(false)}>
              <ItemFields item={{}} section={section.key} />
              <div><button className="adm-btn">Add to {section.label.toLowerCase()}</button></div>
            </EntityForm>
          </div>
        )}
        {items.length === 0 && !adding && <p className="help" style={{ color: 'var(--a-muted)', fontSize: 13.5 }}>Nothing here yet.</p>}
        {items.map((it, i) => (
          <details key={it.id} className="item-row">
            <summary>
              <span className="t"><b>{it.title}</b><small>{[it.organization, it.period].filter(Boolean).join(' · ')}{it.visible ? '' : ' · hidden'}</small></span>
              <span className="order-btns" onClick={(e) => e.stopPropagation()}>
                <form action={moveProfileItem}><input type="hidden" name="id" value={it.id} /><input type="hidden" name="dir" value="up" /><button disabled={i === 0} aria-label="Move up">↑</button></form>
                <form action={moveProfileItem}><input type="hidden" name="id" value={it.id} /><input type="hidden" name="dir" value="down" /><button disabled={i === items.length - 1} aria-label="Move down">↓</button></form>
              </span>
            </summary>
            <div className="body">
              <EntityForm action={saveProfileItem}>
                <ItemFields item={it} section={section.key} />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <button className="adm-btn">Save</button>
                </div>
              </EntityForm>
              <div><ConfirmButton action={deleteProfileItem} fields={{ id: it.id }} label="Delete entry" title="Delete this entry?" message={<>“{it.title}” will be removed from your profile.</>} /></div>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
