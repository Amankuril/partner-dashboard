import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileText } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { date } from '../../lib/format';
import { Card, ErrorState, PageHeader, PageLoader } from '../../components/ui';

/** Platform policies: the list, or one page when a slug is given. */
export default function Policies() {
  const { slug } = useParams();
  const { data, error, reload } = useApi(slug ? `/cms/${slug}` : '/cms');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data || (slug ? !data.page : !data.pages)) return <PageLoader />;
  if (slug) {
    const p = data.page;
    return (
      <div className="mx-auto max-w-3xl">
        <Link to="/policies" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><ArrowLeft className="size-4" />All policies</Link>
        <Card className="p-8">
          <h1 className="text-2xl font-bold text-ink">{p.title}</h1>
          <p className="mt-1 text-sm text-ink-3">Last updated {date(p.updatedAt)}</p>
          <div className="mt-6 whitespace-pre-line text-[15px] leading-7 text-ink-2">{p.body}</div>
        </Card>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Policies & Terms" subtitle="The agreements that apply to your partnership." />
      <div className="grid gap-4 md:grid-cols-2">
        {data.pages.map(p => (
          <Link key={p.slug} to={`/policies/${p.slug}`}>
            <Card className="group flex h-full items-start gap-4 transition-colors hover:border-line-strong">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text"><FileText className="size-5" /></span>
              <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{p.title}</p><p className="mt-1 line-clamp-2 text-sm text-ink-3">{p.summary}</p><p className="mt-2 text-xs text-ink-3">Updated {date(p.updatedAt)}</p></div>
              <ChevronRight className="mt-1 size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
