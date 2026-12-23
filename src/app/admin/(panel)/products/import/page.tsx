import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import { ImportWizard } from '@/components/admin/products/ImportWizard';
import { PageHeader, Panel } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { can } from '@/lib/admin-roles';
import { IMPORT_FIELDS } from '@/lib/product-import';
import { importLookups } from '@/server/admin/product-import';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Import and export products' };

const fileLink = (query: string) => `/admin/products-file?${query}`;

export default async function ImportPage() {
  const admin = await requireAdmin('catalogue', '/admin/products/import');
  const lookups = await importLookups();
  const fields = IMPORT_FIELDS.filter((field) => can(admin.role, 'money') || field.key !== 'cost');

  return (
    <>
      <PageHeader
        title="Import and export"
        back={{ href: '/admin/products', label: 'Products' }}
        text="Add or update many products at once from a spreadsheet. A row whose SKU is already in the shop updates it; any other row adds a product."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <ImportWizard
          lookups={lookups}
          fields={fields.map(({ key, label, required }) => ({ key, label, required }))}
        />
        <div className="grid content-start gap-6">
          <Panel title="1. Start from the template">
            <p className="text-muted type-small">
              One row per option. Rows with the same web address become options of one product.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" asChild>
                <a href={fileLink('kind=template&format=xlsx')} download>
                  <Download aria-hidden className="size-4" /> Excel template
                </a>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href={fileLink('kind=template&format=csv')} download>
                  CSV template
                </a>
              </Button>
            </div>
            <details className="type-small">
              <summary className="cursor-pointer text-accent-ink">How to fill it in</summary>
              <ul className="mt-3 grid list-disc gap-2 pl-5 text-muted">
                <li>
                  <b className="text-fg">Category</b>: its path, like{' '}
                  <code className="font-mono">decoration/lighting/fog-lamps</code>, or its name when no other
                  category has it.
                </li>
                <li>
                  <b className="text-fg">Prices</b> in rupees, like 12500. A sale price must be lower than the
                  price.
                </li>
                <li>
                  <b className="text-fg">Status</b>: draft, published or archived. A product without a picture
                  stays a draft.
                </li>
                <li>
                  <b className="text-fg">Fits cars</b>: make, model and years, separated by |, like{' '}
                  <code className="font-mono">Toyota Corolla 2014-2020 | Honda Civic 2016-</code>.
                </li>
                <li>
                  <b className="text-fg">Specifications</b>:{' '}
                  <code className="font-mono">Voltage: 12 V | Colour: Black</code>.
                </li>
                <li>
                  <b className="text-fg">Picture links</b>: public https:// links separated by |. They are
                  downloaded and stored with your pictures.
                </li>
                <li>Empty cells leave what is in the shop as it is, except prices, which every row needs.</li>
              </ul>
            </details>
          </Panel>
          <Panel title="Export products">
            <p className="text-muted type-small">
              The same columns as the template, so you can edit prices or stock and import the file back.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" asChild>
                <a href={fileLink('kind=export&format=xlsx')} download>
                  <Download aria-hidden className="size-4" /> Excel
                </a>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href={fileLink('kind=export&format=csv')} download>
                  CSV
                </a>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href={fileLink('kind=export&format=xlsx&status=ACTIVE')} download>
                  Published only
                </a>
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
