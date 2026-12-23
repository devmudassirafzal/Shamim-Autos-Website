'use client';

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
  type VisibilityState,
} from '@tanstack/react-table';
import { ArrowDownUp, Columns3, Copy, ExternalLink, Pencil, Star } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { duplicateProductAction } from '@/actions/admin-products';
import { Empty, Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { formatPaisa } from '@/lib/money';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { ProductRow, ProductSort } from '@/server/admin/products';
import { BulkBar } from './BulkBar';

const STATUS = {
  ACTIVE: { label: 'Published', tone: 'good' },
  DRAFT: { label: 'Draft', tone: 'muted' },
  ARCHIVED: { label: 'Archived', tone: 'warn' },
} as const;

const COLUMN_LABEL: Record<string, string> = {
  image: 'Picture',
  name: 'Name',
  sku: 'SKU',
  category: 'Category',
  brand: 'Brand',
  price: 'Price',
  stock: 'Stock',
  status: 'Status',
  featured: 'Featured',
};
const STORAGE = 'sa-admin-product-columns';

function price(row: ProductRow) {
  if (row.priceFrom === null) return '—';
  return row.priceFrom === row.priceTo
    ? formatPaisa(row.priceFrom)
    : `${formatPaisa(row.priceFrom)} – ${formatPaisa(row.priceTo!)}`;
}

export function ProductsTable({
  rows,
  total,
  deletedView,
  categories,
  sort,
  sortHref,
}: {
  rows: ProductRow[];
  total: number;
  deletedView: boolean;
  categories: { id: string; name: string; depth: number }[];
  sort: ProductSort;
  sortHref: Record<ProductSort, string>;
}) {
  const router = useRouter();
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [copying, startCopy] = useTransition();

  // Column choice is remembered on this device only.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE);
      if (saved) setVisibility(JSON.parse(saved) as VisibilityState);
    } catch {}
  }, []);
  useEffect(() => setSelection({}), [rows]);

  const columns = useMemo<ColumnDef<ProductRow>[]>(
    () => [
      {
        id: 'select',
        enableHiding: false,
        header: ({ table }) => (
          <input
            type="checkbox"
            aria-label="Select all products on this page"
            className="size-4 accent-[var(--color-neon)]"
            checked={table.getIsAllRowsSelected()}
            ref={(input) => {
              if (input) input.indeterminate = table.getIsSomeRowsSelected();
            }}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.name}`}
            className="size-4 accent-[var(--color-neon)]"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
      },
      {
        id: 'image',
        header: () => <span className="sr-only">Picture</span>,
        cell: ({ row }) =>
          row.original.image ? (
            <Image
              src={row.original.image.url}
              alt=""
              width={48}
              height={48}
              className="size-12 max-w-none rounded-control border border-line bg-raised object-contain"
            />
          ) : (
            <span className="grid size-12 shrink-0 place-items-center rounded-control border border-dashed border-line-strong type-mono-label text-muted">
              None
            </span>
          ),
      },
      {
        id: 'name',
        enableHiding: false,
        header: () => (
          <Link
            href={sortHref[sort === 'name' ? 'name-desc' : 'name']}
            className="inline-flex items-center gap-1 hover:text-fg"
          >
            Name <ArrowDownUp aria-hidden className="size-3" />
            <span className="sr-only">, sort</span>
          </Link>
        ),
        cell: ({ row }) => (
          <div className="grid min-w-48 gap-0.5">
            <Link href={`/admin/products/${row.original.id}`} className="font-medium hover:text-neon">
              {row.original.name}
            </Link>
            <span className="flex flex-wrap gap-1">
              {row.original.options > 1 && (
                <span className="type-mono-label text-muted">{row.original.options} options</span>
              )}
              {row.original.isDemo && <Tag>Demo</Tag>}
            </span>
          </div>
        ),
      },
      {
        id: 'sku',
        header: 'SKU',
        cell: ({ row }) => <span className="font-mono whitespace-nowrap text-muted">{row.original.sku}</span>,
      },
      { id: 'category', header: 'Category', cell: ({ row }) => row.original.category },
      {
        id: 'brand',
        header: 'Brand',
        cell: ({ row }) => row.original.brand ?? <span className="text-muted">—</span>,
      },
      {
        id: 'price',
        header: () => <span className="block text-right">Price</span>,
        cell: ({ row }) => (
          <span className="block text-right whitespace-nowrap tabular-nums">
            {price(row.original)}
            {row.original.onSale && (
              <span className="block">
                <Tag tone="bad">Sale</Tag>
              </span>
            )}
          </span>
        ),
      },
      {
        id: 'stock',
        header: () => <span className="block text-right">Stock</span>,
        cell: ({ row }) => (
          <span
            className={cn(
              'block text-right tabular-nums',
              row.original.stock === 0 ? 'text-danger-ink' : row.original.low && 'text-warn-ink',
            )}
          >
            {row.original.stock}
            {row.original.stock === 0 ? (
              <span className="sr-only"> (out of stock)</span>
            ) : (
              row.original.low && <span className="sr-only"> (low)</span>
            )}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) =>
          row.original.deleted ? (
            <Tag tone="bad">Deleted</Tag>
          ) : (
            <Tag tone={STATUS[row.original.status].tone}>{STATUS[row.original.status].label}</Tag>
          ),
      },
      {
        id: 'featured',
        header: () => <span className="sr-only">Featured</span>,
        cell: ({ row }) =>
          row.original.isFeatured ? (
            <Star aria-label="Featured" className="size-4 fill-neon text-neon" />
          ) : (
            <span className="sr-only">Not featured</span>
          ),
      },
      {
        id: 'actions',
        enableHiding: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="icon-sm" asChild>
              <Link href={`/admin/products/${row.original.id}`} aria-label={`Edit ${row.original.name}`}>
                <Pencil aria-hidden />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Duplicate ${row.original.name}`}
              disabled={copying}
              onClick={() =>
                startCopy(async () => {
                  const result = await duplicateProductAction(row.original.id);
                  if (!result.ok) return void toast.error(result.message);
                  toast.success('Copied as a draft.');
                  router.push(`/admin/products/${result.id}`);
                })
              }
            >
              <Copy aria-hidden />
            </Button>
            {row.original.status === 'ACTIVE' && !row.original.deleted && (
              <Button variant="ghost" size="icon-sm" asChild>
                <a
                  href={`/product/${row.original.slug}`}
                  target="_blank"
                  rel="noopener"
                  aria-label={`View ${row.original.name} in the shop`}
                >
                  <ExternalLink aria-hidden />
                </a>
              </Button>
            )}
          </div>
        ),
      },
    ],
    [copying, router, sort, sortHref],
  );

  // Paging, sorting and filtering happen on the server, so only one page of rows is ever here.
  // eslint-disable-next-line react-hooks/incompatible-library -- the table is rebuilt from server rows on each page anyway
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection, columnVisibility: visibility },
    onRowSelectionChange: setSelection,
    onColumnVisibilityChange: (updater) =>
      setVisibility((current) => {
        const next = typeof updater === 'function' ? updater(current) : updater;
        try {
          localStorage.setItem(STORAGE, JSON.stringify(next));
        } catch {}
        return next;
      }),
  });
  const selected = Object.keys(selection).filter((id) => selection[id]);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted type-small" role="status">
          {total} product{total === 1 ? '' : 's'}
          {selected.length > 0 && `, ${selected.length} selected`}
        </p>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="sm">
              <Columns3 aria-hidden className="size-4" /> Columns
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-popover min-w-48 rounded-card border border-line-strong bg-raised p-1 shadow-overlay"
            >
              {table
                .getAllLeafColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenu.CheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                    onSelect={(event) => event.preventDefault()}
                    className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 outline-none type-small data-highlighted:bg-hover"
                  >
                    <span
                      className={cn(
                        'grid size-4 place-items-center rounded-sm border border-control',
                        column.getIsVisible() && 'border-neon bg-neon text-void',
                      )}
                    >
                      {column.getIsVisible() && '✓'}
                    </span>
                    {COLUMN_LABEL[column.id]}
                  </DropdownMenu.CheckboxItem>
                ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {selected.length > 0 && (
        <BulkBar
          ids={selected}
          deletedView={deletedView}
          categories={categories}
          onDone={() => setSelection({})}
        />
      )}

      {rows.length ? (
        <div
          role="region"
          aria-label="Products"
          tabIndex={0}
          className="relative overflow-x-auto rounded-card border border-line bg-surface outline-none focus-visible:border-accent-ink"
        >
          <table className="w-full min-w-[760px] border-collapse text-left type-small">
            <thead className="border-b border-line type-mono-label text-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th key={header.id} scope="col" className="px-3 py-3 font-normal first:w-10">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    'border-b border-line last:border-0 hover:bg-hover/50',
                    row.getIsSelected() && 'bg-neon/5',
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="No products match"
          text="Try other filters, or add a product."
          action={
            <Button size="sm" asChild>
              <Link href="/admin/products/new">Add product</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
