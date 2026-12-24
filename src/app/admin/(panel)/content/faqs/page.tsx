import type { Metadata } from 'next';
import { FaqList } from '@/components/admin/content/ContentLists';
import { FilterLinks, PageHeader, Panel } from '@/components/admin/ui';
import { FAQ_TOPICS } from '@/lib/content';
import { listFaqs } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Questions & answers' };

export default async function FaqsPage({ searchParams }: PageProps<'/admin/content/faqs'>) {
  await requireAdmin('content', '/admin/content/faqs');
  const { topic: wanted } = await searchParams;
  const topic = FAQ_TOPICS.find((item) => item.key === wanted) ?? FAQ_TOPICS[0];
  const faqs = await listFaqs(topic.key);
  return (
    <>
      <PageHeader
        back={{ href: '/admin/content', label: 'Content' }}
        title="Questions & answers"
        text="Shown on the questions page. Each service's own questions are under Content, Services."
      />
      <Panel>
        <FilterLinks
          label="Topic"
          items={FAQ_TOPICS.map((item) => ({
            href: `/admin/content/faqs?topic=${item.key}`,
            label: item.label,
            active: item.key === topic.key,
          }))}
        />
        <FaqList key={topic.key} topic={topic.key} items={faqs} />
      </Panel>
    </>
  );
}
