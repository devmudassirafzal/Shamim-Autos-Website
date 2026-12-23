'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { fieldProblem, invalid, type ActionResult } from '@/lib/action-result';
import {
  brandSchema,
  categorySchema,
  makeSchema,
  modelSchema,
  vehicleVariantSchema,
} from '@/schemas/admin-catalogue';
import { deleteBrand, saveBrand } from '@/server/admin/brands';
import { deleteCategory, saveCategory, saveTree, TreeProblem } from '@/server/admin/categories';
import { withAdmin } from '@/server/admin/session';
import { parseCsv } from '@/lib/product-import';
import {
  deleteVehicle,
  importVehicles,
  parseVehicleRows,
  saveMake,
  saveModel,
  saveVehicleVariant,
  VehicleTaken,
} from '@/server/admin/vehicles';

// Categories, brands and cars. Each change refreshes the shop, whose menus and filters read them.

const refresh = () => revalidatePath('/', 'layout');
const id = z.string().min(1).max(40);

export async function saveTreeAction(placements: unknown): Promise<ActionResult<{ moved: number }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = z
      .array(z.object({ id, parentId: id.nullable(), sortOrder: z.int().min(0).max(10_000) }))
      .max(2000)
      .safeParse(placements);
    if (!parsed.success)
      return { ok: false, message: 'The new order could not be read. Reload the page and try again.' };
    try {
      const moved = await saveTree(parsed.data, admin.userId);
      refresh();
      return { ok: true, moved };
    } catch (error) {
      if (error instanceof TreeProblem) return { ok: false, message: error.message };
      throw error;
    }
  });
}

export async function saveCategoryAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    try {
      const saved = await saveCategory(parsed.data, admin.userId);
      refresh();
      return { ok: true, id: saved };
    } catch (error) {
      if (error instanceof TreeProblem)
        return error.message === 'slug'
          ? fieldProblem('slug', 'Another category here uses this web address.')
          : { ok: false, message: error.message };
      throw error;
    }
  });
}

export async function deleteCategoryAction(categoryId: string): Promise<ActionResult> {
  return withAdmin('catalogue', async (admin) => {
    if (!id.safeParse(categoryId).success) return { ok: false, message: 'This category no longer exists.' };
    const problem = await deleteCategory(categoryId, admin.userId);
    if (problem) return { ok: false, message: problem };
    refresh();
    return { ok: true };
  });
}

export async function saveBrandAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = brandSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const result = await saveBrand(parsed.data, admin.userId);
    if ('field' in result) return fieldProblem(result.field, result.message);
    refresh();
    return { ok: true, id: result.id };
  });
}

export async function deleteBrandAction(brandId: string): Promise<ActionResult> {
  return withAdmin('catalogue', async (admin) => {
    if (!id.safeParse(brandId).success) return { ok: false, message: 'This brand no longer exists.' };
    await deleteBrand(brandId, admin.userId);
    refresh();
    return { ok: true };
  });
}

const vehicleCall = async (run: () => Promise<string>): Promise<ActionResult<{ id: string }>> => {
  try {
    const saved = await run();
    refresh();
    return { ok: true, id: saved };
  } catch (error) {
    if (error instanceof VehicleTaken) return fieldProblem(error.field, error.message);
    throw error;
  }
};

export async function saveMakeAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = makeSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    return vehicleCall(() => saveMake(parsed.data, admin.userId));
  });
}

export async function saveModelAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = modelSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    return vehicleCall(() => saveModel(parsed.data, admin.userId));
  });
}

export async function saveVehicleVariantAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = vehicleVariantSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    return vehicleCall(() => saveVehicleVariant(parsed.data, admin.userId));
  });
}

export async function deleteVehicleAction(
  kind: 'make' | 'model' | 'variant',
  vehicleId: string,
): Promise<ActionResult> {
  return withAdmin('catalogue', async (admin) => {
    if (!['make', 'model', 'variant'].includes(kind) || !id.safeParse(vehicleId).success)
      return { ok: false, message: 'This car no longer exists.' };
    const problem = await deleteVehicle(kind, vehicleId, admin.userId);
    if (problem) return { ok: false, message: problem };
    refresh();
    return { ok: true };
  });
}

/** A CSV of cars. Rows with problems are reported and nothing is saved until the whole file is clean. */
export async function importVehiclesAction(
  csv: string,
): Promise<ActionResult<{ added: number; rows: number }>> {
  return withAdmin('catalogue', async (admin) => {
    if (typeof csv !== 'string' || csv.length > 2_000_000)
      return { ok: false, message: 'The file is too big. Split it into parts under 2 MB.' };
    const { rows, errors } = parseVehicleRows(parseCsv(csv));
    if (errors.length)
      return {
        ok: false,
        message: errors.slice(0, 8).join(' ') + (errors.length > 8 ? ` And ${errors.length - 8} more.` : ''),
      };
    if (!rows.length) return { ok: false, message: 'The file has no rows under the headings.' };
    const added = await importVehicles(rows, admin.userId);
    refresh();
    return { ok: true, added, rows: rows.length };
  });
}
