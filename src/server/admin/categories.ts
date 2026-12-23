import 'server-only';
import { db } from '../db';
import { logActivity } from './activity';

// Categories form a tree. `path` (the address under /shop) is built from the slugs of a category and its
// parents, and a category's type (parts or decoration) is its top category's type. Both are recomputed
// here whenever the tree or a slug changes.

export async function categoryTree() {
  const rows = await db().category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      parentId: true,
      name: true,
      slug: true,
      path: true,
      type: true,
      isActive: true,
      icon: true,
      imageUrl: true,
      _count: { select: { products: { where: { deletedAt: null } } } },
    },
  });
  return rows.map(({ _count, ...row }) => ({ ...row, products: _count.products }));
}
export type CategoryNode = Awaited<ReturnType<typeof categoryTree>>[number];

export type Placement = { id: string; parentId: string | null; sortOrder: number };

/** Rewrites every path and type from the parents, in one transaction. Throws on a loop. */
async function rebuildPaths(tx: Parameters<Parameters<ReturnType<typeof db>['$transaction']>[0]>[0]) {
  const rows = await tx.category.findMany({
    select: { id: true, parentId: true, slug: true, type: true, path: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const next = new Map<string, { path: string; type: (typeof rows)[number]['type'] }>();
  const resolve = (id: string, seen: Set<string>): { path: string; type: (typeof rows)[number]['type'] } => {
    if (next.has(id)) return next.get(id)!;
    if (seen.has(id)) throw new Error('A category cannot sit inside itself.');
    seen.add(id);
    const row = byId.get(id)!;
    const parent = row.parentId ? resolve(row.parentId, seen) : null;
    const value = { path: parent ? `${parent.path}/${row.slug}` : row.slug, type: parent?.type ?? row.type };
    next.set(id, value);
    return value;
  };
  for (const row of rows) resolve(row.id, new Set());
  const changed = rows.filter(
    (row) => next.get(row.id)!.path !== row.path || next.get(row.id)!.type !== row.type,
  );
  // Two passes, so swapping two paths never hits the unique index halfway.
  for (const row of changed)
    await tx.category.update({ where: { id: row.id }, data: { path: `__moving__/${row.id}` } });
  for (const row of changed) await tx.category.update({ where: { id: row.id }, data: next.get(row.id)! });
  return changed.length;
}

export class TreeProblem extends Error {}

/** Saves a new order and nesting for the whole tree. */
export async function saveTree(placements: Placement[], userId: string) {
  return db().$transaction(
    async (tx) => {
      const ids = new Set((await tx.category.findMany({ select: { id: true } })).map((row) => row.id));
      if (
        placements.length !== ids.size ||
        placements.some((item) => !ids.has(item.id) || (item.parentId && !ids.has(item.parentId)))
      )
        throw new TreeProblem(
          'The categories changed while you were editing. Reload the page and try again.',
        );
      for (const item of placements)
        await tx.category.update({
          where: { id: item.id },
          data: { parentId: item.parentId, sortOrder: item.sortOrder },
        });
      try {
        const moved = await rebuildPaths(tx);
        await logActivity(
          { userId, action: 'update', entity: 'category', details: { name: 'Category order', moved } },
          tx,
        );
        return moved;
      } catch (error) {
        throw new TreeProblem(error instanceof Error ? error.message : 'The tree could not be saved.');
      }
    },
    { timeout: 30_000 },
  );
}

export type CategoryData = {
  id: string;
  parentId: string | null;
  type: 'PARTS' | 'DECORATION';
  name: string;
  slug: string;
  description: string | null;
  seoText: string | null;
  imageUrl: string | null;
  icon: string | null;
  bannerUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isActive: boolean;
};

export const categoryForForm = (id: string) =>
  db().category.findUnique({
    where: { id },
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
  });

/** The fields staff edit, for the activity log. */
const snapshot = (row: CategoryData & { path: string; sortOrder: number }) => ({
  name: row.name,
  slug: row.slug,
  path: row.path,
  parentId: row.parentId,
  type: row.type,
  description: row.description,
  seoText: row.seoText,
  imageUrl: row.imageUrl,
  icon: row.icon,
  bannerUrl: row.bannerUrl,
  seoTitle: row.seoTitle,
  seoDescription: row.seoDescription,
  isActive: row.isActive,
});

export async function saveCategory(data: CategoryData, userId: string) {
  return db().$transaction(async (tx) => {
    const siblings = await tx.category.findFirst({
      where: { parentId: data.parentId, slug: data.slug, id: data.id ? { not: data.id } : undefined },
      select: { id: true },
    });
    if (siblings) throw new TreeProblem('slug');
    const { id, ...fields } = data;
    const before = id ? await tx.category.findUnique({ where: { id } }) : null;
    if (id && !before) throw new TreeProblem('This category no longer exists.');
    const parent = fields.parentId
      ? await tx.category.findUnique({ where: { id: fields.parentId }, select: { path: true, type: true } })
      : null;
    const draftPath = parent ? `${parent.path}/${fields.slug}` : fields.slug;
    let saved;
    if (id) saved = await tx.category.update({ where: { id }, data: fields });
    else {
      const last = await tx.category.aggregate({
        where: { parentId: fields.parentId },
        _max: { sortOrder: true },
      });
      saved = await tx.category.create({
        data: {
          ...fields,
          type: parent?.type ?? fields.type,
          path: draftPath,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      });
    }
    await rebuildPaths(tx);
    const after = snapshot(saved);
    if (before) {
      const old = snapshot(before);
      await logActivity(
        {
          userId,
          action: 'update',
          entity: 'category',
          entityId: saved.id,
          before: old,
          after,
          details: { name: saved.name },
        },
        tx,
      );
    } else
      await logActivity(
        {
          userId,
          action: 'create',
          entity: 'category',
          entityId: saved.id,
          after: { name: saved.name, path: draftPath },
        },
        tx,
      );
    return saved.id;
  });
}

/** Only an empty category can go: products and subcategories must be moved first. */
export async function deleteCategory(id: string, userId: string) {
  return db().$transaction(async (tx) => {
    const category = await tx.category.findUnique({
      where: { id },
      select: { name: true, _count: { select: { children: true, products: true } } },
    });
    if (!category) return 'This category no longer exists.';
    if (category._count.children) return `Move its ${category._count.children} subcategories first.`;
    if (category._count.products)
      return `Move its ${category._count.products} products first (deleted products count too).`;
    await tx.category.delete({ where: { id } });
    await logActivity(
      { userId, action: 'delete', entity: 'category', entityId: id, details: { name: category.name } },
      tx,
    );
    return null;
  });
}
