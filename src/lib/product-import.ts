import { parseRupees } from './money';
import { slugify } from './utils';

// Bulk import and export of products. One spreadsheet row is one option (variant). Rows that share a
// product address (slug) are options of the same product. A row whose SKU is already in the shop updates
// that option and its product; any other row creates one. Pure functions: tested in tests/unit.

/** At most this many rows per request: the browser sends a big file in parts, so each request stays small. */
export const IMPORT_CHUNK = 50;

export const IMPORT_FIELDS = [
  { key: 'sku', label: 'SKU', required: true, aliases: ['sku', 'item code', 'code'] },
  {
    key: 'name',
    label: 'Product name',
    required: true,
    aliases: ['name', 'product', 'product name', 'title'],
  },
  {
    key: 'slug',
    label: 'Web address (slug)',
    required: false,
    aliases: ['slug', 'url', 'handle', 'web address'],
  },
  {
    key: 'option',
    label: 'Option name',
    required: false,
    aliases: ['option', 'option name', 'variant', 'size', 'colour', 'color'],
  },
  {
    key: 'category',
    label: 'Category',
    required: true,
    aliases: ['category', 'category path', 'collection'],
  },
  { key: 'brand', label: 'Brand', required: false, aliases: ['brand', 'make', 'manufacturer'] },
  {
    key: 'partNumber',
    label: 'OEM / part number',
    required: false,
    aliases: ['part number', 'oem', 'oem number', 'part no', 'mpn'],
  },
  { key: 'price', label: 'Price (Rs)', required: true, aliases: ['price', 'regular price', 'mrp'] },
  {
    key: 'salePrice',
    label: 'Sale price (Rs)',
    required: false,
    aliases: ['sale price', 'discount price', 'offer price'],
  },
  {
    key: 'cost',
    label: 'Cost price (Rs)',
    required: false,
    aliases: ['cost', 'cost price', 'purchase price'],
  },
  { key: 'stock', label: 'Stock', required: false, aliases: ['stock', 'quantity', 'qty', 'inventory'] },
  {
    key: 'lowStockAt',
    label: 'Low-stock alert at',
    required: false,
    aliases: ['low stock', 'low stock at', 'reorder level'],
  },
  {
    key: 'weightGrams',
    label: 'Weight (grams)',
    required: false,
    aliases: ['weight', 'weight grams', 'grams'],
  },
  { key: 'status', label: 'Status', required: false, aliases: ['status', 'published'] },
  { key: 'featured', label: 'Featured', required: false, aliases: ['featured'] },
  { key: 'condition', label: 'Condition', required: false, aliases: ['condition'] },
  { key: 'universal', label: 'Fits every car', required: false, aliases: ['universal', 'fits all'] },
  {
    key: 'fits',
    label: 'Fits cars',
    required: false,
    aliases: ['fits', 'compatibility', 'vehicles', 'cars'],
  },
  { key: 'summary', label: 'Summary', required: false, aliases: ['summary', 'short description'] },
  { key: 'description', label: 'Description', required: false, aliases: ['description', 'body', 'details'] },
  {
    key: 'specs',
    label: 'Specifications',
    required: false,
    aliases: ['specs', 'specifications', 'attributes'],
  },
  {
    key: 'images',
    label: 'Picture links',
    required: false,
    aliases: ['images', 'image', 'image urls', 'pictures', 'photos'],
  },
] as const;

export type FieldKey = (typeof IMPORT_FIELDS)[number]['key'];
export type Mapping = Partial<Record<FieldKey, number>>;
export type RawRow = Record<FieldKey, string>;

export const TEMPLATE_EXAMPLE: RawRow = {
  sku: 'FL-2041',
  name: 'LED Fog Lamp Kit, 12 V',
  slug: 'led-fog-lamp-kit-12v',
  option: 'Standard',
  category: 'decoration/lighting/fog-lamps',
  brand: 'Osram',
  partNumber: '81210-0D030',
  price: '6500',
  salePrice: '5900',
  cost: '4200',
  stock: '12',
  lowStockAt: '3',
  weightGrams: '800',
  status: 'draft',
  featured: 'no',
  condition: 'new',
  universal: 'no',
  fits: 'Toyota Corolla 2014-2020 | Honda Civic 2016-',
  summary: 'Bright white fog lamps with wiring and switch.',
  description: 'Plug-and-play kit.\n\nIncludes both lamps, relay and switch.',
  specs: 'Voltage: 12 V | Colour temperature: 6000 K',
  images: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
};

// ---------- CSV ----------

/** RFC 4180 CSV: quoted fields may hold commas, quotes ("") and line breaks. A leading byte-order mark is ignored. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

/** Cells that start like a formula are prefixed, so a spreadsheet never runs them. */
const safeCell = (value: string) =>
  /^[=+\-@\t\r]/.test(value) && !/^-?\d/.test(value) ? `'${value}` : value;

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    const text = safeCell(value === null || value === undefined ? '' : String(value));
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  // The byte-order mark makes Excel read the file as UTF-8.
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

// ---------- Mapping ----------

const normal = (text: string) =>
  text
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Matches spreadsheet headings to fields by name. Each heading is used once. */
export function guessMapping(headers: string[]): Mapping {
  const mapping: Mapping = {};
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const names = [normal(field.label), ...field.aliases.map(normal)];
    const index = headers.findIndex((header, at) => !used.has(at) && names.includes(normal(header)));
    if (index >= 0) {
      mapping[field.key] = index;
      used.add(index);
    }
  }
  return mapping;
}

export const missingRequired = (mapping: Mapping) =>
  IMPORT_FIELDS.filter((field) => field.required && mapping[field.key] === undefined).map(
    (field) => field.label,
  );

export function applyMapping(cells: unknown[], mapping: Mapping): RawRow {
  const row = {} as RawRow;
  for (const field of IMPORT_FIELDS) {
    const index = mapping[field.key];
    const value = index === undefined ? '' : cells[index];
    row[field.key] =
      value === null || value === undefined
        ? ''
        : value instanceof Date
          ? value.toISOString().slice(0, 10)
          : String(value).trim();
  }
  return row;
}

// ---------- Validation ----------

export type Lookups = {
  /** Lowercase category path and lowercase name to id. A name that is used twice is left out. */
  categories: Map<string, string>;
  /** Lowercase brand name to id. Unknown brands are created. */
  brands: Map<string, string>;
  /** Lowercase "make model" to model id. */
  models: Map<string, { id: string; yearFrom: number; yearTo: number | null }>;
};

export type ParsedRow = {
  line: number;
  sku: string;
  name: string;
  slug: string;
  option: string;
  categoryId: string;
  brand: string | null;
  partNumber: string | null;
  pricePaisa: number;
  salePaisa: number | null;
  costPaisa: number | null;
  stock: number | null;
  lowStockAt: number | null;
  weightGrams: number | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED' | null;
  featured: boolean | null;
  condition: 'NEW' | 'USED' | null;
  universal: boolean | null;
  fits: { modelId: string; yearFrom: number; yearTo: number | null }[] | null;
  summary: string | null;
  description: string | null;
  specs: { name: string; value: string }[] | null;
  images: string[] | null;
};

export type RowResult = { line: number; sku: string; name: string; errors: string[]; row: ParsedRow | null };

const YES = new Set(['yes', 'y', 'true', '1', 'x']);
const NO = new Set(['no', 'n', 'false', '0', '']);

function flag(value: string, label: string, errors: string[]) {
  const text = value.toLowerCase();
  if (!text) return null;
  if (YES.has(text)) return true;
  if (NO.has(text)) return false;
  errors.push(`${label} must be yes or no.`);
  return null;
}

function count(value: string, label: string, errors: string[]) {
  const text = value.replace(/,/g, '');
  if (!text) return null;
  if (!/^\d+$/.test(text) || Number(text) > 1_000_000) {
    errors.push(`${label} must be a whole number.`);
    return null;
  }
  return Number(text);
}

const STATUS: Record<string, ParsedRow['status']> = {
  draft: 'DRAFT',
  published: 'ACTIVE',
  active: 'ACTIVE',
  live: 'ACTIVE',
  archived: 'ARCHIVED',
  hidden: 'ARCHIVED',
};

/** "Toyota Corolla 2014-2020 | Honda Civic 2016-" or "Suzuki Mehran" (every year it was made). */
export function parseFits(text: string, models: Lookups['models'], errors: string[]) {
  const fits: NonNullable<ParsedRow['fits']> = [];
  for (const part of text
    .split(/[|;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)) {
    const match = /^(.*?)(?:\s+(\d{4})\s*(?:-\s*(\d{4})?)?)?$/.exec(part)!;
    const model = models.get(match[1]!.toLowerCase().replace(/\s+/g, ' '));
    if (!model) {
      errors.push(`Unknown car "${match[1]}". Use the make and model as listed under Vehicles.`);
      continue;
    }
    const yearFrom = match[2] ? Number(match[2]) : model.yearFrom;
    const yearTo = match[2]
      ? match[3]
        ? Number(match[3])
        : part.includes('-')
          ? null
          : yearFrom
      : model.yearTo;
    if (yearTo !== null && yearTo < yearFrom) errors.push(`"${part}": the last year is before the first.`);
    else fits.push({ modelId: model.id, yearFrom, yearTo });
  }
  return fits;
}

export function validateRow(raw: RawRow, line: number, lookups: Lookups): RowResult {
  const errors: string[] = [];
  const sku = raw.sku.trim();
  if (!sku) errors.push('SKU is empty.');
  else if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(sku) || sku.length > 60)
    errors.push('SKU may only use letters, numbers, dots, dashes and slashes.');
  const name = raw.name.trim();
  if (name.length < 2) errors.push(name ? 'Product name is too short.' : 'Product name is empty.');
  if (name.length > 160) errors.push('Product name is over 160 characters.');
  const slug = slugify(raw.slug || name).slice(0, 120);
  if (!slug) errors.push('The web address is empty.');

  const categoryKey = raw.category
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '');
  const categoryId = lookups.categories.get(categoryKey) ?? '';
  if (!categoryKey) errors.push('Category is empty.');
  else if (!categoryId)
    errors.push(`Unknown category "${raw.category}". Use its path, like decoration/lighting.`);

  const pricePaisa = parseRupees(raw.price);
  if (pricePaisa === null || pricePaisa < 100) errors.push('Price must be at least Rs 1, like 12500.');
  const salePaisa = raw.salePrice ? parseRupees(raw.salePrice) : null;
  if (raw.salePrice && salePaisa === null) errors.push('Sale price is not a number.');
  if (salePaisa !== null && pricePaisa !== null && salePaisa >= pricePaisa)
    errors.push('Sale price must be lower than the price.');
  const costPaisa = raw.cost ? parseRupees(raw.cost) : null;
  if (raw.cost && costPaisa === null) errors.push('Cost price is not a number.');

  const status = raw.status ? (STATUS[raw.status.toLowerCase()] ?? null) : null;
  if (raw.status && !status) errors.push('Status must be draft, published or archived.');
  const condition = raw.condition
    ? (({ new: 'NEW', used: 'USED', reconditioned: 'USED' } as const)[raw.condition.toLowerCase() as 'new'] ??
      null)
    : null;
  if (raw.condition && !condition) errors.push('Condition must be new or used.');

  const images = raw.images
    ? raw.images
        .split(/[|\s]+/)
        .map((url) => url.trim())
        .filter(Boolean)
    : null;
  for (const url of images ?? [])
    if (!/^https:\/\/[^\s]+$/i.test(url))
      errors.push(`Picture link "${url.slice(0, 60)}" must start with https://`);
  if ((images?.length ?? 0) > 20) errors.push('Twenty pictures at most.');

  const specs = raw.specs
    ? raw.specs
        .split('|')
        .map((item) => item.trim())
        .filter(Boolean)
        .flatMap((item) => {
          const at = item.indexOf(':');
          if (at < 1) {
            errors.push(`Spec "${item.slice(0, 40)}" needs a name and value, like "Voltage: 12 V".`);
            return [];
          }
          return [
            {
              name: item.slice(0, at).trim().slice(0, 60),
              value: item
                .slice(at + 1)
                .trim()
                .slice(0, 200),
            },
          ];
        })
    : null;

  const row: ParsedRow = {
    line,
    sku,
    name,
    slug,
    option: raw.option.trim().slice(0, 60) || 'Standard',
    categoryId,
    brand: raw.brand.trim().slice(0, 60) || null,
    partNumber: raw.partNumber.trim().slice(0, 80) || null,
    pricePaisa: pricePaisa ?? 0,
    salePaisa,
    costPaisa,
    stock: count(raw.stock, 'Stock', errors),
    lowStockAt: count(raw.lowStockAt, 'Low-stock alert', errors),
    weightGrams: count(raw.weightGrams, 'Weight', errors),
    status,
    featured: flag(raw.featured, 'Featured', errors),
    condition,
    universal: flag(raw.universal, 'Fits every car', errors),
    fits: raw.fits ? parseFits(raw.fits, lookups.models, errors) : null,
    summary: raw.summary.slice(0, 300) || null,
    description: raw.description.slice(0, 20_000) || null,
    specs,
    images,
  };
  return { line, sku, name, errors, row: errors.length ? null : row };
}

/** Checks rows against each other: the same SKU twice, or one address given two different names. */
export function crossCheck(results: RowResult[]) {
  const skus = new Map<string, number>();
  const slugNames = new Map<string, string>();
  for (const result of results) {
    const key = result.sku.toUpperCase();
    if (key && skus.has(key)) result.errors.push(`SKU also on line ${skus.get(key)}.`);
    else if (key) skus.set(key, result.line);
    const row = result.row;
    if (row) {
      const name = slugNames.get(row.slug);
      if (name === undefined) slugNames.set(row.slug, row.name);
      // The first name given wins, so one odd row does not fail the rows after it.
      else if (name !== row.name)
        result.errors.push(
          `Web address "${row.slug}" is used by "${name}" too. Give options of one product the same name.`,
        );
    }
    if (result.errors.length) result.row = null;
  }
  return results;
}

/** Rows grouped into products, by address, in the order they first appear. */
export function groupRows(rows: ParsedRow[]) {
  const groups = new Map<string, ParsedRow[]>();
  for (const row of rows) groups.set(row.slug, [...(groups.get(row.slug) ?? []), row]);
  return [...groups.values()];
}

/** Plain text to the description editor's format: blank lines make paragraphs, single breaks stay. */
export function textToRichText(text: string) {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!paragraphs.length) return null;
  return {
    type: 'doc',
    content: paragraphs.map((paragraph) => ({
      type: 'paragraph',
      content: paragraph
        .split('\n')
        .flatMap((line, index) => [...(index ? [{ type: 'hardBreak' }] : []), { type: 'text', text: line }]),
    })),
  };
}
