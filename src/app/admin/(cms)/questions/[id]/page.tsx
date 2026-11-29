import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getQuestion, listArticles, listLectures, listQuestions, parseJson } from '@/lib/content';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteQuestion } from '../../../actions';
import { QuestionForm } from './QuestionForm';

type Props = { params: Promise<{ id: string }> };
export const metadata = { title: 'Question' };

export default async function EditQuestion({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const q = id === 'new' ? null : await getQuestion(Number(id));
  if (id !== 'new' && !q) notFound();
  const categories = Array.from(new Set((await listQuestions({ status: 'any' })).map((x) => x.category).filter(Boolean)));
  return (
    <>
      <div className="adm-head">
        <div><p className="adm-crumb"><Link href="/admin/questions">Q&amp;A</Link> /</p><h1>{q ? 'Edit answer' : 'New question'}</h1></div>
        {q && <ConfirmButton action={deleteQuestion} fields={{ id: q.id }} label="Delete" title="Delete this question?" message="It will be permanently removed. To hide it instead, choose Archive." />}
      </div>
      <QuestionForm q={q} categories={categories}
        articles={(await listArticles({ status: 'any' })).map((a) => ({ id: a.id, title: a.title }))}
        lectures={(await listLectures({ status: 'any' })).map((l) => ({ id: l.id, title: l.title }))}
        relArticles={parseJson<number[]>(q?.related_article_ids, [])} relLectures={parseJson<number[]>(q?.related_lecture_ids, [])} />
    </>
  );
}
