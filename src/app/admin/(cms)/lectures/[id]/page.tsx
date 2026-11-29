import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getLecture, getMedia, listLectures, parseJson } from '@/lib/content';
import { summarize } from '@/lib/media-summary';
import { LectureForm } from './LectureForm';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteLecture } from '../../../actions';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return { title: id === 'new' ? 'New lecture' : await (await getLecture(Number(id)))?.title ?? 'Lecture' };
}

export default async function EditLecture({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const l = id === 'new' ? null : await getLecture(Number(id));
  if (id !== 'new' && !l) notFound();
  const topics = Array.from(new Set((await listLectures({ status: 'any' })).map((x) => x.topic).filter(Boolean)));
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="adm-crumb"><Link href="/admin/lectures">Lectures</Link> /</p>
          <h1>{l ? l.title : 'New lecture'}</h1>
        </div>
        {l && <ConfirmButton action={deleteLecture} fields={{ id: l.id }} label="Delete lecture" title="Delete this lecture?" message={<>“{l.title}” will be removed from the website. Uploaded files stay in the media library. This cannot be undone — to hide it instead, use <b>Archive</b>.</>} />}
      </div>
      <LectureForm
        lecture={l}
        topics={topics}
        media={{ cover: summarize(await getMedia(l?.cover_media_id)), pdf: summarize(await getMedia(l?.pdf_media_id)), pptx: summarize(await getMedia(l?.pptx_media_id)), video: summarize(await getMedia(l?.video_media_id)) }}
        resources={parseJson(l?.resources, [])}
      />
    </>
  );
}
