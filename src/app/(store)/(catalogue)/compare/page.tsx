import type { Metadata } from 'next';
import { CompareView } from '@/components/lists/CompareView';

export const metadata: Metadata = { title: 'Compare products', robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <header className="grid gap-2">
        <h1 className="type-h1">Compare products</h1>
        <p className="text-muted type-body">
          Up to four products side by side. Add more with the compare button on any product.
        </p>
      </header>
      <CompareView />
    </div>
  );
}
