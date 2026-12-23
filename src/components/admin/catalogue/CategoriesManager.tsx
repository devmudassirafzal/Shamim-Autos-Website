'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { deleteCategoryAction, saveCategoryAction } from '@/actions/admin-catalogue';
import { CATEGORY_ICONS } from '@/components/layout/category-icons';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { Dialog, SheetContent } from '@/components/ui/dialog';
import { controlClasses, Field, Input, Textarea } from '@/components/ui/field';
import { showFieldErrors } from '@/lib/action-result';
import { toast } from '@/lib/toast';
import { cn, slugify } from '@/lib/utils';
import { type CategoryInput, categorySchema } from '@/schemas/admin-catalogue';
import type { CategoryNode } from '@/server/admin/categories';
import { PictureField } from '../PictureField';
import { CategoryTree } from './CategoryTree';

const select = cn(controlClasses, 'h-12 px-4 type-body');

function CategoryForm({
  initial,
  nodes,
  onDone,
}: {
  initial: CategoryInput;
  nodes: CategoryNode[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [saving, start] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const {
    register,
    control,
    setValue,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CategoryInput>({ defaultValues: initial, resolver: zodResolver(categorySchema) as never });
  const parentId = useWatch({ control, name: 'parentId' });
  const ownBranch = (id: string) =>
    initial.id &&
    nodes
      .find((node) => node.id === id)
      ?.path.startsWith(nodes.find((node) => node.id === initial.id)?.path ?? '\0');

  const submit = handleSubmit((values) =>
    start(async () => {
      const result = await saveCategoryAction(values);
      if (!result.ok) {
        showFieldErrors(result, setError);
        return void toast.error(result.message);
      }
      toast.success(initial.id ? 'Category saved.' : 'Category added.');
      onDone();
      router.refresh();
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <Field label="Name" htmlFor="cat-name" error={errors.name?.message}>
        <Input
          id="cat-name"
          {...register('name', {
            onChange: (event) => !slugTouched && setValue('slug', slugify(event.target.value).slice(0, 80)),
          })}
          aria-invalid={errors.name ? true : undefined}
        />
      </Field>
      <Field
        label="Web address"
        htmlFor="cat-slug"
        hint="Changing it changes the category's link in the shop."
        error={errors.slug?.message}
      >
        <Input
          id="cat-slug"
          {...register('slug', { onChange: () => setSlugTouched(true) })}
          aria-invalid={errors.slug ? true : undefined}
          className="font-mono"
        />
      </Field>
      <Field label="Inside" htmlFor="cat-parent">
        <select id="cat-parent" {...register('parentId')} className={select}>
          <option value="">Top level</option>
          {nodes
            .filter((node) => node.id !== initial.id && !ownBranch(node.id))
            .map((node) => (
              <option key={node.id} value={node.id}>
                {node.path}
              </option>
            ))}
        </select>
      </Field>
      {!parentId && (
        <Field label="Department" htmlFor="cat-type">
          <select id="cat-type" {...register('type')} className={select}>
            <option value="PARTS">Spare parts</option>
            <option value="DECORATION">Decoration</option>
          </select>
        </Field>
      )}
      <Field label="Icon" htmlFor="cat-icon" hint="Shown in menus and on category tiles.">
        <select id="cat-icon" {...register('icon')} className={select}>
          <option value="">Usual icon</option>
          {Object.keys(CATEGORY_ICONS).map((name) => (
            <option key={name} value={name}>
              {name.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}
            </option>
          ))}
        </select>
      </Field>
      <Controller
        control={control}
        name="imageUrl"
        render={({ field }) => (
          <PictureField
            label="Picture"
            hint="Square, shown on category tiles."
            value={field.value}
            onChange={field.onChange}
            folder="categories"
            error={errors.imageUrl?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="bannerUrl"
        render={({ field }) => (
          <PictureField
            label="Banner"
            hint="Wide, 3 to 1, across the top of the category page."
            value={field.value}
            onChange={field.onChange}
            folder="categories"
            wide
            error={errors.bannerUrl?.message}
          />
        )}
      />
      <Field
        label="Description"
        htmlFor="cat-description"
        hint="One or two lines under the heading."
        error={errors.description?.message}
      >
        <Textarea
          id="cat-description"
          rows={3}
          maxLength={500}
          {...register('description')}
          className="min-h-24"
        />
      </Field>
      <Field
        label="Longer text for search engines"
        htmlFor="cat-seotext"
        hint="Shown at the bottom of the category page. Optional."
        error={errors.seoText?.message}
      >
        <Textarea id="cat-seotext" rows={4} maxLength={5000} {...register('seoText')} />
      </Field>
      <Field label="Page title for Google" htmlFor="cat-seotitle" error={errors.seoTitle?.message}>
        <Input id="cat-seotitle" maxLength={70} {...register('seoTitle')} />
      </Field>
      <Field label="Description for Google" htmlFor="cat-seodesc" error={errors.seoDescription?.message}>
        <Textarea
          id="cat-seodesc"
          rows={2}
          maxLength={160}
          {...register('seoDescription')}
          className="min-h-20"
        />
      </Field>
      <Controller
        control={control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Shown in the shop" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>
          {initial.id ? 'Save category' : 'Add category'}
        </Button>
        {initial.id && (
          <Button
            variant="danger"
            loading={deleting}
            onClick={() => {
              if (!window.confirm(`Delete “${initial.name}”? This cannot be undone.`)) return;
              startDelete(async () => {
                const result = await deleteCategoryAction(initial.id!);
                if (!result.ok) return void toast.error(result.message);
                toast.success('Category deleted.');
                onDone();
                router.refresh();
              });
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}

export type CategoryDetails = Omit<CategoryInput, 'id'> & { id: string };

export function CategoriesManager({ nodes, details }: { nodes: CategoryNode[]; details: CategoryDetails[] }) {
  const [editing, setEditing] = useState<CategoryInput | null>(null);
  const blank: CategoryInput = {
    id: '',
    parentId: '',
    type: 'PARTS',
    name: '',
    slug: '',
    description: '',
    seoText: '',
    imageUrl: '',
    icon: '',
    bannerUrl: '',
    seoTitle: '',
    seoDescription: '',
    isActive: true,
  };

  return (
    <>
      <CategoryTree
        nodes={nodes}
        onAdd={() => setEditing(blank)}
        onEdit={(id) => {
          const found = details.find((item) => item.id === id);
          if (found) setEditing(found);
        }}
      />
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent
          side="right"
          title={editing?.id ? `Edit ${editing.name}` : 'Add a category'}
          className="max-w-lg overflow-y-auto"
        >
          {editing && (
            <CategoryForm
              key={editing.id || 'new'}
              initial={editing}
              nodes={nodes}
              onDone={() => setEditing(null)}
            />
          )}
        </SheetContent>
      </Dialog>
    </>
  );
}
