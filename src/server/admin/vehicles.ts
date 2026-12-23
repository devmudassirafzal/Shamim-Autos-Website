import 'server-only';
import { slugify } from '@/lib/utils';
import { db } from '../db';
import { logActivity } from './activity';

export class VehicleTaken extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

export async function vehicleTree() {
  return db().vehicleMake.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
      models: {
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          yearFrom: true,
          yearTo: true,
          isActive: true,
          _count: { select: { compatibility: true } },
          variants: {
            orderBy: { name: 'asc' },
            select: { id: true, name: true, engineCc: true, fuel: true },
          },
        },
      },
    },
  });
}
export type VehicleTree = Awaited<ReturnType<typeof vehicleTree>>;

const prismaUnique = (error: unknown) => (error as { code?: string })?.code === 'P2002';

export async function saveMake(
  data: { id: string; name: string; slug: string; isActive: boolean },
  userId: string,
) {
  const { id, ...fields } = data;
  try {
    const saved = id
      ? await db().vehicleMake.update({ where: { id }, data: fields })
      : await db().vehicleMake.create({ data: fields });
    await logActivity({
      userId,
      action: id ? 'update' : 'create',
      entity: 'vehicle',
      entityId: saved.id,
      details: { name: saved.name },
    });
    return saved.id;
  } catch (error) {
    if (prismaUnique(error)) throw new VehicleTaken('name', 'This make is already listed.');
    throw error;
  }
}

export async function saveModel(
  data: {
    id: string;
    makeId: string;
    name: string;
    slug: string;
    yearFrom: number;
    yearTo: number | null;
    isActive: boolean;
  },
  userId: string,
) {
  const { id, ...fields } = data;
  try {
    const saved = id
      ? await db().vehicleModel.update({ where: { id }, data: fields })
      : await db().vehicleModel.create({ data: fields });
    await logActivity({
      userId,
      action: id ? 'update' : 'create',
      entity: 'vehicle',
      entityId: saved.id,
      details: { name: saved.name, years: `${saved.yearFrom}-${saved.yearTo ?? ''}` },
    });
    return saved.id;
  } catch (error) {
    if (prismaUnique(error))
      throw new VehicleTaken('slug', 'This make already has a model with this web address.');
    throw error;
  }
}

export async function saveVehicleVariant(
  data: { id: string; modelId: string; name: string; engineCc: number | null; fuel: string | null },
  userId: string,
) {
  const { id, ...fields } = data;
  try {
    const saved = id
      ? await db().vehicleVariant.update({ where: { id }, data: fields })
      : await db().vehicleVariant.create({ data: fields });
    await logActivity({
      userId,
      action: id ? 'update' : 'create',
      entity: 'vehicle',
      entityId: saved.id,
      details: { name: saved.name },
    });
    return saved.id;
  } catch (error) {
    if (prismaUnique(error)) throw new VehicleTaken('name', 'This model already has this variant.');
    throw error;
  }
}

/**
 * Deleting a car also removes it from product compatibility and customers' garages, so it is refused while
 * products still list it.
 */
export async function deleteVehicle(kind: 'make' | 'model' | 'variant', id: string, userId: string) {
  const where =
    kind === 'make'
      ? { model: { makeId: id } }
      : kind === 'model'
        ? { modelId: id }
        : { vehicleVariantId: id };
  const used = await db().productCompatibility.count({ where });
  if (used)
    return `${used} product fit${used === 1 ? '' : 's'} list this car. Remove it from them first, or hide the car instead.`;
  const name =
    kind === 'make'
      ? (
          await db()
            .vehicleMake.delete({ where: { id } })
            .catch(() => null)
        )?.name
      : kind === 'model'
        ? (
            await db()
              .vehicleModel.delete({ where: { id } })
              .catch(() => null)
          )?.name
        : (
            await db()
              .vehicleVariant.delete({ where: { id } })
              .catch(() => null)
          )?.name;
  if (!name) return 'This car no longer exists.';
  await logActivity({ userId, action: 'delete', entity: 'vehicle', entityId: id, details: { name, kind } });
  return null;
}

export type VehicleCsvRow = {
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number | null;
  variant: string | null;
  engineCc: number | null;
  fuel: string | null;
};

/** "make,model,year_from,year_to,variant,engine_cc,fuel": adds what is missing, never deletes. */
export function parseVehicleRows(rows: string[][]): { rows: VehicleCsvRow[]; errors: string[] } {
  const errors: string[] = [];
  const out: VehicleCsvRow[] = [];
  const [header, ...body] = rows;
  const names = (header ?? []).map((cell) => cell.toLowerCase().replace(/[^a-z]/g, ''));
  const at = (name: string, ...aliases: string[]) =>
    names.findIndex((cell) => [name, ...aliases].includes(cell));
  const col = {
    make: at('make', 'brand'),
    model: at('model'),
    from: at('yearfrom', 'from', 'year'),
    to: at('yearto', 'to'),
    variant: at('variant', 'trim', 'version'),
    cc: at('enginecc', 'cc', 'engine'),
    fuel: at('fuel'),
  };
  if (col.make < 0 || col.model < 0 || col.from < 0)
    return {
      rows: [],
      errors: ['The file needs make, model and year_from columns. Download the template to see the layout.'],
    };
  body.forEach((cells, index) => {
    const line = index + 2;
    const get = (i: number) => (i >= 0 ? (cells[i] ?? '').trim() : '');
    const make = get(col.make);
    const model = get(col.model);
    const from = Number(get(col.from));
    const toText = get(col.to);
    const to = toText ? Number(toText) : null;
    const ccText = get(col.cc);
    if (!make || !model) return void errors.push(`Line ${line}: make and model are needed.`);
    if (!Number.isInteger(from) || from < 1950 || from > 2100)
      return void errors.push(`Line ${line}: year_from must be a year like 2014.`);
    if (to !== null && (!Number.isInteger(to) || to < from))
      return void errors.push(`Line ${line}: year_to must be empty or a year after year_from.`);
    if (ccText && !/^\d{2,5}$/.test(ccText))
      return void errors.push(`Line ${line}: engine_cc must be a number like 1300.`);
    out.push({
      make: make.slice(0, 40),
      model: model.slice(0, 60),
      yearFrom: from,
      yearTo: to,
      variant: get(col.variant).slice(0, 60) || null,
      engineCc: ccText ? Number(ccText) : null,
      fuel: get(col.fuel).slice(0, 20) || null,
    });
  });
  return { rows: out, errors };
}

export async function importVehicles(rows: VehicleCsvRow[], userId: string) {
  let added = 0;
  await db().$transaction(
    async (tx) => {
      for (const row of rows) {
        const makeSlug = slugify(row.make);
        let make = await tx.vehicleMake.findFirst({
          where: { OR: [{ slug: makeSlug }, { name: { equals: row.make, mode: 'insensitive' } }] },
        });
        if (!make) {
          make = await tx.vehicleMake.create({ data: { name: row.make, slug: makeSlug } });
          added++;
        }
        const modelSlug = slugify(row.model);
        let model = await tx.vehicleModel.findUnique({
          where: { makeId_slug: { makeId: make.id, slug: modelSlug } },
        });
        if (!model) {
          model = await tx.vehicleModel.create({
            data: {
              makeId: make.id,
              name: row.model,
              slug: modelSlug,
              yearFrom: row.yearFrom,
              yearTo: row.yearTo,
            },
          });
          added++;
        } else if (
          row.yearFrom < model.yearFrom ||
          (model.yearTo !== null && (row.yearTo === null || row.yearTo > model.yearTo))
        ) {
          // A wider year range in the file widens the model's years.
          await tx.vehicleModel.update({
            where: { id: model.id },
            data: {
              yearFrom: Math.min(row.yearFrom, model.yearFrom),
              yearTo:
                row.yearTo === null || model.yearTo === null ? null : Math.max(row.yearTo, model.yearTo),
            },
          });
        }
        if (row.variant) {
          const exists = await tx.vehicleVariant.findUnique({
            where: { modelId_name: { modelId: model.id, name: row.variant } },
          });
          if (!exists) {
            await tx.vehicleVariant.create({
              data: { modelId: model.id, name: row.variant, engineCc: row.engineCc, fuel: row.fuel },
            });
            added++;
          }
        }
      }
      await logActivity(
        { userId, action: 'import', entity: 'vehicle', details: { rows: rows.length, added } },
        tx,
      );
    },
    { timeout: 60_000 },
  );
  return added;
}
