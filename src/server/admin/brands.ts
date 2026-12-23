import 'server-only';
import { db } from '../db';
import { logActivity } from './activity';

export async function brandList() {
  const rows = await db().brand.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      isDemo: true,
      _count: { select: { products: { where: { deletedAt: null } } } },
    },
  });
  return rows.map(({ _count, ...row }) => ({ ...row, products: _count.products }));
}

export async function saveBrand(
  data: { id: string; name: string; slug: string; logoUrl: string | null },
  userId: string,
): Promise<{ field: string; message: string } | { id: string }> {
  const clash = await db().brand.findFirst({
    where: {
      OR: [{ name: { equals: data.name, mode: 'insensitive' } }, { slug: data.slug }],
      id: data.id ? { not: data.id } : undefined,
    },
    select: { name: true, slug: true },
  });
  if (clash)
    return clash.slug === data.slug
      ? { field: 'slug', message: 'Another brand uses this web address.' }
      : { field: 'name', message: 'This brand is already listed.' };
  const { id, ...fields } = data;
  const before = id
    ? await db().brand.findUnique({ where: { id }, select: { name: true, slug: true, logoUrl: true } })
    : null;
  const saved = id
    ? await db().brand.update({ where: { id }, data: fields })
    : await db().brand.create({ data: fields });
  await logActivity(
    before
      ? {
          userId,
          action: 'update',
          entity: 'brand',
          entityId: saved.id,
          before,
          after: fields,
          details: { name: saved.name },
        }
      : { userId, action: 'create', entity: 'brand', entityId: saved.id, after: fields },
  );
  return { id: saved.id };
}

/** Products keep their details; they just lose the brand. */
export async function deleteBrand(id: string, userId: string) {
  const brand = await db().brand.findUnique({ where: { id }, select: { name: true } });
  if (!brand) return;
  await db().brand.delete({ where: { id } });
  await logActivity({
    userId,
    action: 'delete',
    entity: 'brand',
    entityId: id,
    details: { name: brand.name },
  });
}
