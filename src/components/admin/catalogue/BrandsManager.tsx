'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteBrandAction, saveBrandAction } from '@/actions/admin-catalogue';
import { Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { toast } from '@/lib/toast';
import { slugify } from '@/lib/utils';
import type { brandList } from '@/server/admin/brands';
import { PictureField } from '../PictureField';

type Brand = Awaited<ReturnType<typeof brandList>>[number];

function BrandForm({ brand, onDone }: { brand?: Brand; onDone: () => void }) {
  const router = useRouter();
  const [saving, start] = useTransition();
  const [name, setName] = useState(brand?.name ?? '');
  const [slug, setSlug] = useState(brand?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(brand));
  const [logoUrl, setLogoUrl] = useState<string | null>(brand?.logoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      const result = await saveBrandAction({ id: brand?.id ?? '', name, slug, logoUrl: logoUrl ?? '' });
      if (!result.ok) {
        setErrors(result.fields ?? { name: result.message });
        return;
      }
      toast.success(brand ? 'Brand saved.' : 'Brand added.');
      onDone();
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field label="Name" htmlFor="brand-name" error={errors.name}>
        <Input
          id="brand-name"
          value={name}
          autoFocus
          aria-invalid={errors.name ? true : undefined}
          onChange={(event) => {
            setName(event.target.value);
            if (!slugTouched) setSlug(slugify(event.target.value).slice(0, 80));
          }}
        />
      </Field>
      <Field label="Web address" htmlFor="brand-slug" hint="Used in shop filters." error={errors.slug}>
        <Input
          id="brand-slug"
          value={slug}
          className="font-mono"
          aria-invalid={errors.slug ? true : undefined}
          onChange={(event) => {
            setSlug(event.target.value);
            setSlugTouched(true);
          }}
        />
      </Field>
      <PictureField
        label="Logo"
        hint="On a transparent or dark background."
        value={logoUrl}
        onChange={setLogoUrl}
        folder="brands"
        error={errors.logoUrl}
      />
      <Button type="submit" loading={saving}>
        {brand ? 'Save brand' : 'Add brand'}
      </Button>
    </form>
  );
}

export function BrandsManager({ brands }: { brands: Brand[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Brand | 'new' | null>(null);
  const [, start] = useTransition();
  const remove = (brand: Brand) => {
    const note = brand.products ? ` Its ${brand.products} products stay in the shop without a brand.` : '';
    if (!window.confirm(`Delete ${brand.name}?${note} This cannot be undone.`)) return;
    start(async () => {
      const result = await deleteBrandAction(brand.id);
      if (!result.ok) return void toast.error(result.message);
      toast.success(`${brand.name} deleted.`);
      router.refresh();
    });
  };

  return (
    <>
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
          <Plus aria-hidden className="size-4" /> Add brand
        </Button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {brands.map((brand) => (
          <li
            key={brand.id}
            className="flex items-center gap-3 rounded-card border border-line bg-surface p-3"
          >
            <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-control bg-raised">
              {brand.logoUrl ? (
                <Image src={brand.logoUrl} alt="" fill sizes="56px" className="object-contain p-1" />
              ) : (
                <span aria-hidden className="font-display text-muted type-h4">
                  {brand.name.slice(0, 1)}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{brand.name}</span>
              <Link
                href={`/admin/products?brand=${brand.id}`}
                className="text-muted type-small hover:text-fg"
              >
                {brand.products} product{brand.products === 1 ? '' : 's'}
              </Link>{' '}
              {brand.isDemo && <Tag>Demo</Tag>}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${brand.name}`}
              onClick={() => setEditing(brand)}
            >
              <Pencil aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${brand.name}`}
              onClick={() => remove(brand)}
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent title={editing === 'new' ? 'Add a brand' : `Edit ${editing?.name ?? ''}`}>
          {editing && (
            <BrandForm brand={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
