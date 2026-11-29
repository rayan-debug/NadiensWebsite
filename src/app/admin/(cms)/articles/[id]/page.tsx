import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getArticle, getMedia, getSettings, listArticles, displayName } from '@/lib/content';
import { summarize } from '@/lib/media-summary';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteArticle } from '../../../actions';
import { ArticleForm } from './ArticleForm';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return { title: id === 'new' ? 'New article' : await (await getArticle(Number(id)))?.title ?? 'Article' };
}

export default async function EditArticle({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const a = id === 'new' ? null : await getArticle(Number(id));
  if (id !== 'new' && !a) notFound();
  const categories = Array.from(new Set((await listArticles({ status: 'any' })).map((x) => x.category).filter(Boolean)));
  const hasNewerAutosave = !!(a?.autosave && a.autosaved_at && a.autosaved_at > a.updated_at);
  return (
    <>
      <div className="adm-head">
        <div><p className="adm-crumb"><Link href="/admin/articles">Articles</Link> /</p><h1>{a ? a.title : 'New article'}</h1></div>
        {a && <ConfirmButton action={deleteArticle} fields={{ id: a.id }} label="Delete article" title="Delete this article?" message={<>“{a.title}” will be permanently deleted. To hide it instead, choose <b>Archive</b>.</>} />}
      </div>
      <ArticleForm article={a} cover={summarize(await getMedia(a?.cover_media_id))} categories={categories} defaultAuthor={displayName(await getSettings())} autosave={hasNewerAutosave ? JSON.parse(a!.autosave!) : null} autosavedAt={hasNewerAutosave ? a!.autosaved_at : null} />
    </>
  );
}
