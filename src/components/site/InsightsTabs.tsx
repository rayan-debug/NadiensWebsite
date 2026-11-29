import Link from 'next/link';

export function InsightsTabs({ current }: { current: 'articles' | 'questions' }) {
  return (
    <nav className="tabs" aria-label="Insights">
      <Link href="/articles" aria-current={current === 'articles' ? 'page' : undefined}>Articles</Link>
      <Link href="/questions" aria-current={current === 'questions' ? 'page' : undefined}>Questions &amp; answers</Link>
    </nav>
  );
}
