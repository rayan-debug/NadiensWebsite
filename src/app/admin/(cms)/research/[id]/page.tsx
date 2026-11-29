import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getMedia, getResearch } from '@/lib/content';
import { summarize } from '@/lib/media-summary';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteResearch } from '../../../actions';
import { ResearchForm } from './ResearchForm';

type Props = { params: Promise<{ id: string }> };
export const metadata = { title: 'Research entry' };

export default async function EditResearch({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const r = id === 'new' ? null : await getResearch(Number(id));
  if (id !== 'new' && !r) notFound();
  return (
    <>
      <div className="adm-head">
        <div><p className="adm-crumb"><Link href="/admin/research">Research</Link> /</p><h1>{r ? r.title : 'New entry'}</h1></div>
        {r && <ConfirmButton action={deleteResearch} fields={{ id: r.id }} label="Delete" title="Delete this entry?" message="It will be permanently removed from the academic portfolio." />}
      </div>
      <ResearchForm r={r} pdf={summarize(await getMedia(r?.pdf_media_id))} />
    </>
  );
}
