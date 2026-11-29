import { requireUser } from '@/lib/auth';
import { getMediaMany, getSettings, profileBySection } from '@/lib/content';
import { summarize } from '@/lib/media-summary';
import { PROFILE_SECTIONS } from '@/lib/types';
import { SettingsForm } from './SettingsForm';
import { ProfileItems } from './ProfileItems';

export const metadata = { title: 'Profile & site' };

export default async function ProfileAdmin() {
  await requireUser();
  const s = await getSettings();
  const media = await getMediaMany([s.portraitMediaId, s.heroMediaId, s.aboutMediaId, s.speakingMediaId, s.ogMediaId, ...s.galleryMediaIds]);
  const sum = (id: number | null) => summarize(media.get(id ?? 0));
  const items = await profileBySection(true);
  return (
    <>
      <div className="adm-head"><div><h1>Profile &amp; site</h1><p>Your name, biography, photographs, contact details and every section of your CV.</p></div></div>
      <SettingsForm s={s} media={{ portrait: sum(s.portraitMediaId), hero: sum(s.heroMediaId), about: sum(s.aboutMediaId), speaking: sum(s.speakingMediaId), og: sum(s.ogMediaId) }} gallery={s.galleryMediaIds.map((id) => sum(id)).filter((x) => x !== null)} />
      <div className="adm-head" style={{ marginTop: 40 }}><div><h1 style={{ fontSize: 28 }}>CV sections</h1><p>Each entry appears on the Profile page; education and certifications also appear in the Academic portfolio. Only add information you have verified.</p></div></div>
      <div style={{ display: 'grid', gap: 18 }}>
        {PROFILE_SECTIONS.map((sec) => <ProfileItems key={sec.key} section={sec} items={items[sec.key] ?? []} />)}
      </div>
    </>
  );
}
