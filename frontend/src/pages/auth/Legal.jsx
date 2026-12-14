import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { Logo } from '../../components/layout/AuthLayout';
import { Card, Skeleton } from '../../components/ui';
import { date } from '../../lib/format';

/** A policy page anyone can read (linked from the sign-up forms). */
export default function Legal() {
  const { slug } = useParams();
  const { data, error } = useApi(`/legal/${slug}`);
  return (
    <div className="min-h-full">
      <div className="bg-grid bg-grid-fade pointer-events-none fixed inset-x-0 top-0 h-80" />
      <div className="relative mx-auto max-w-3xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between"><Logo /><Link to="/" className="flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><ArrowLeft className="size-4" />Home</Link></div>
        <Card className="p-8">
          {error ? <p className="text-ink-3">This page could not be found.</p> : !data ? <Skeleton className="h-64" /> : (
            <>
              <h1 className="text-2xl font-bold text-ink">{data.page.title}</h1>
              <p className="mt-1 text-sm text-ink-3">Last updated {date(data.page.updatedAt)}</p>
              <div className="mt-6 whitespace-pre-line text-[15px] leading-7 text-ink-2">{data.page.body}</div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
