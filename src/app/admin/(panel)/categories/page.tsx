import type { Metadata } from 'next';
import { CategoriesManager } from '@/components/admin/catalogue/CategoriesManager';
import { PageHeader } from '@/components/admin/ui';
import { categoryTree } from '@/server/admin/categories';
import { db } from '@/server/db';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Categories' };

export default async function CategoriesPage() {
  await requireAdmin('catalogue', '/admin/categories');
  const [nodes, rows] = await Promise.all([
    categoryTree(),
    db().category.findMany({
      select: {
        id: true,
        parentId: true,
        type: true,
        name: true,
        slug: true,
        description: true,
        seoText: true,
        imageUrl: true,
        icon: true,
        bannerUrl: true,
        seoTitle: true,
        seoDescription: true,
        isActive: true,
      },
    }),
  ]);
  // The form edits text, so empty values become empty boxes.
  const details = rows.map((row) => ({
    ...row,
    parentId: row.parentId ?? '',
    description: row.description ?? '',
    seoText: row.seoText ?? '',
    imageUrl: row.imageUrl ?? '',
    icon: row.icon ?? '',
    bannerUrl: row.bannerUrl ?? '',
    seoTitle: row.seoTitle ?? '',
    seoDescription: row.seoDescription ?? '',
  }));
  return (
    <>
      <PageHeader
        title="Categories"
        text="Category pages, shop filters and the product form follow this tree. The main menu is fixed in the site's settings, so a new top-level category needs a developer to add it there."
      />
      <CategoriesManager nodes={nodes} details={details} />
    </>
  );
}
