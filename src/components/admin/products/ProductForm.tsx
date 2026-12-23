'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Copy, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId, useState, useTransition } from 'react';
import { Controller, type FieldErrors, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { duplicateProductAction, saveProductAction } from '@/actions/admin-products';
import { Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { controlClasses, Field, Input, Textarea } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/states';
import { showFieldErrors } from '@/lib/action-result';
import { formatPaisa, parseRupees } from '@/lib/money';
import { toast } from '@/lib/toast';
import { cn, slugify } from '@/lib/utils';
import { emptyVariant, type ProductInput, productSchema } from '@/schemas/admin-product';
import type { CategoryOption, ProductChip, VehicleOptions } from '@/server/admin/products';
import { useUnsavedGuard } from '../useUnsavedGuard';
import { CompatibilityEditor } from './CompatibilityEditor';
import { MediaManager } from './MediaManager';
import { ProductSearch } from './ProductSearch';

const RichTextEditor = dynamic(() => import('./RichTextEditor'), {
  ssr: false,
  loading: () => <Skeleton className="h-60 w-full" />,
});

const select = cn(controlClasses, 'h-12 px-4 type-body');

const SECTIONS = [
  ['basics', 'Basics'],
  ['options', 'Price and stock'],
  ['media', 'Pictures'],
  ['description', 'Description'],
  ['specs', 'Specifications'],
  ['fits', 'Fits these cars'],
  ['related', 'Related products'],
  ['seo', 'Search engines'],
] as const;

function Section({
  id,
  title,
  text,
  children,
}: {
  id: string;
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="@container grid scroll-mt-24 gap-4 rounded-card border border-line bg-surface p-4 sm:p-6"
    >
      <div className="grid gap-1">
        <h2 id={`${id}-title`} className="type-h4">
          {title}
        </h2>
        {text && <p className="text-muted type-small">{text}</p>}
      </div>
      {children}
    </section>
  );
}

/** Text with an error tag for react-hook-form's nested errors. */
const err = (errors: FieldErrors, path: string): string | undefined => {
  const found = path
    .split('.')
    .reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], errors) as
    { message?: string } | undefined;
  return found?.message;
};

type Props = {
  initial: ProductInput;
  categories: CategoryOption[];
  brands: { id: string; name: string }[];
  vehicles: VehicleOptions;
  related: ProductChip[];
  canSeeCost: boolean;
  /** For an existing product. */
  meta?: { slug: string; isDemo: boolean; deleted: boolean };
};

export function ProductForm({
  initial,
  categories,
  brands,
  vehicles,
  related: initialRelated,
  canSeeCost,
  meta,
}: Props) {
  const router = useRouter();
  const formId = useId();
  const [saving, startSave] = useTransition();
  const [copying, startCopy] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [related, setRelated] = useState(initialRelated);
  const form = useForm<ProductInput>({
    defaultValues: initial,
    resolver: zodResolver(productSchema) as never,
    mode: 'onTouched',
  });
  const {
    register,
    control,
    setValue,
    getValues,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = form;
  const variants = useFieldArray({ control, name: 'variants' });
  const specs = useFieldArray({ control, name: 'specs' });
  const [type, name, slug, seoTitle, seoDescription, summary, status, universal] = useWatch({
    control,
    name: ['type', 'name', 'slug', 'seoTitle', 'seoDescription', 'summary', 'status', 'isUniversal'],
  });
  useUnsavedGuard(isDirty && !saving);

  const save = handleSubmit(
    () =>
      startSave(async () => {
        const values = getValues();
        const result = await saveProductAction(values);
        if (!result.ok) {
          showFieldErrors(result, setError);
          toast.error(result.message);
          return;
        }
        toast.success(initial.id ? 'Product saved.' : 'Product created.');
        reset(values);
        if (!initial.id) router.replace(`/admin/products/${result.id}`);
        else router.refresh();
      }),
    (problems) => {
      toast.error('Please check the marked fields.');
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
      if (problems.images && !first) document.getElementById('media')?.scrollIntoView({ behavior: 'smooth' });
    },
  );

  const typedCategories = categories.filter((category) => category.type === type);
  const descriptionId = `${formId}-description`;

  return (
    <form onSubmit={save} noValidate className="grid gap-6 pb-28 xl:grid-cols-[1fr_18rem]">
      <div className="grid min-w-0 gap-6">
        <Section id="basics" title="Basics">
          <Field label="Product name" htmlFor="name" error={err(errors, 'name')}>
            <Input
              id="name"
              {...register('name', {
                onChange: (event) => {
                  if (!slugTouched)
                    setValue('slug', slugify(event.target.value).slice(0, 120), { shouldDirty: true });
                },
              })}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby="name-note"
              autoComplete="off"
            />
          </Field>
          <Field
            label="Web address"
            htmlFor="slug"
            hint={`shamimautos.com/product/${slug || '…'}`}
            error={err(errors, 'slug')}
          >
            <Input
              id="slug"
              {...register('slug', { onChange: () => setSlugTouched(true) })}
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby="slug-note"
              autoComplete="off"
              className="font-mono"
            />
          </Field>
          <div className="grid gap-4 @lg:grid-cols-2">
            <Field label="Type" htmlFor="type">
              <select
                id="type"
                {...register('type', {
                  onChange: () => setValue('categoryId', '', { shouldDirty: true }),
                })}
                className={select}
              >
                <option value="PARTS">Spare part</option>
                <option value="DECORATION">Decoration</option>
              </select>
            </Field>
            <Field label="Category" htmlFor="categoryId" error={err(errors, 'categoryId')}>
              <select
                id="categoryId"
                {...register('categoryId')}
                aria-invalid={errors.categoryId ? true : undefined}
                aria-describedby="categoryId-note"
                className={select}
              >
                <option value="">Choose a category</option>
                {typedCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {'\u2003'.repeat(category.depth)}
                    {category.name}
                    {category.isActive ? '' : ' (hidden)'}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Brand" htmlFor="brandId" hint="Add brands under Brands.">
              <select
                id="brandId"
                {...register('brandId')}
                aria-describedby="brandId-note"
                className={select}
              >
                <option value="">No brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Condition" htmlFor="condition">
              <select id="condition" {...register('condition')} className={select}>
                <option value="NEW">New</option>
                <option value="USED">Used or reconditioned</option>
              </select>
            </Field>
          </div>
          <Field
            label="Short summary"
            htmlFor="summary"
            hint="One or two lines under the name. Optional."
            error={err(errors, 'summary')}
          >
            <Textarea
              id="summary"
              rows={2}
              maxLength={300}
              {...register('summary')}
              aria-describedby="summary-note"
              className="min-h-20"
            />
          </Field>
        </Section>

        <Section
          id="options"
          title="Price and stock"
          text="Most products have one option. Add more for sizes, colours or packs; each has its own SKU, price and stock."
        >
          <ul className="grid gap-4">
            {variants.fields.map((field, index) => (
              <VariantRow
                key={field.id}
                index={index}
                form={form}
                canSeeCost={canSeeCost}
                canRemove={variants.fields.length > 1}
                onRemove={() => variants.remove(index)}
              />
            ))}
          </ul>
          {err(errors, 'variants') && <p className="text-danger-ink type-small">{err(errors, 'variants')}</p>}
          <Button
            variant="secondary"
            size="sm"
            className="justify-self-start"
            onClick={() =>
              variants.append({
                ...emptyVariant(),
                name: `Option ${variants.fields.length + 1}`,
                sku: `${getValues('variants.0.sku') || 'SKU'}-${variants.fields.length + 1}`,
              })
            }
          >
            <Plus aria-hidden className="size-4" /> Add an option
          </Button>
        </Section>

        <Section
          id="media"
          title="Pictures"
          text="Clear pictures on a plain background sell best. Describe each one for people who cannot see it."
        >
          <Controller
            control={control}
            name="images"
            render={({ field }) => (
              <MediaManager
                value={field.value as never}
                onChange={(items) => field.onChange(items)}
                name={name || 'Product'}
                errors={{
                  message: err(errors, 'images'),
                  items: (
                    errors.images as unknown as ({ alt?: { message?: string } } | undefined)[] | undefined
                  )?.map?.((item) => (item?.alt ? { alt: item.alt.message } : undefined)),
                }}
              />
            )}
          />
          <Field
            label="Video link"
            htmlFor="videoUrl"
            hint="Optional. A YouTube or Vimeo link."
            error={err(errors, 'videoUrl')}
          >
            <Input
              id="videoUrl"
              type="url"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              {...register('videoUrl')}
              aria-describedby="videoUrl-note"
            />
          </Field>
        </Section>

        <Section id="description" title="Description">
          <span id={`${descriptionId}-label`} className="sr-only">
            Description
          </span>
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <RichTextEditor
                id={descriptionId}
                value={field.value}
                onChange={field.onChange}
                labelledBy={`${descriptionId}-label`}
              />
            )}
          />
        </Section>

        <Section
          id="specs"
          title="Specifications"
          text="Shown as a table on the product page, for example Voltage: 12 V."
        >
          {specs.fields.length > 0 && (
            <ul className="grid gap-2">
              {specs.fields.map((field, index) => (
                <li key={field.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                  <div>
                    <label htmlFor={`spec-${index}-name`} className="sr-only">
                      Spec {index + 1} name
                    </label>
                    <input
                      id={`spec-${index}-name`}
                      {...register(`specs.${index}.name`)}
                      placeholder="Name"
                      aria-invalid={err(errors, `specs.${index}.name`) ? true : undefined}
                      className={cn(controlClasses, 'h-10 px-3 type-small')}
                    />
                    {err(errors, `specs.${index}.name`) && (
                      <p className="text-danger-ink type-small">{err(errors, `specs.${index}.name`)}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor={`spec-${index}-value`} className="sr-only">
                      Spec {index + 1} value
                    </label>
                    <input
                      id={`spec-${index}-value`}
                      {...register(`specs.${index}.value`)}
                      placeholder="Value"
                      aria-invalid={err(errors, `specs.${index}.value`) ? true : undefined}
                      className={cn(controlClasses, 'h-10 px-3 type-small')}
                    />
                    {err(errors, `specs.${index}.value`) && (
                      <p className="text-danger-ink type-small">{err(errors, `specs.${index}.value`)}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove spec ${index + 1}`}
                    onClick={() => specs.remove(index)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button
            variant="secondary"
            size="sm"
            className="justify-self-start"
            onClick={() => specs.append({ name: '', value: '' })}
          >
            <Plus aria-hidden className="size-4" /> Add a spec
          </Button>
        </Section>

        <Section id="fits" title="Fits these cars">
          <Controller
            control={control}
            name="compatibility"
            render={({ field }) => (
              <CompatibilityEditor
                vehicles={vehicles}
                rows={field.value as never}
                onRows={field.onChange}
                universal={universal}
                onUniversal={(value) => setValue('isUniversal', value, { shouldDirty: true })}
                productId={initial.id || undefined}
                errors={errors.compatibility as never}
              />
            )}
          />
        </Section>

        <Section
          id="related"
          title="Related products"
          text="Shown under “You may also need” on the product page. Leave empty to show others from the same category."
        >
          {related.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {related.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center gap-2 rounded-pill border border-line-strong py-1 pr-1 pl-1"
                >
                  {product.image ? (
                    <Image
                      src={product.image}
                      alt=""
                      width={28}
                      height={28}
                      className="size-7 rounded-pill bg-raised object-contain"
                    />
                  ) : (
                    <span className="size-7 rounded-pill bg-raised" />
                  )}
                  <span className="max-w-48 truncate type-small">{product.name}</span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => {
                      const next = related.filter((item) => item.id !== product.id);
                      setRelated(next);
                      setValue(
                        'relatedIds',
                        next.map((item) => item.id),
                        { shouldDirty: true },
                      );
                    }}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {related.length < 12 && (
            <ProductSearch
              label="Add a related product"
              exceptId={initial.id || undefined}
              excludeIds={related.map((item) => item.id)}
              onPick={(product) => {
                const next = [
                  ...related,
                  { id: product.id, name: product.name, image: product.image, sku: product.sku },
                ];
                setRelated(next);
                setValue(
                  'relatedIds',
                  next.map((item) => item.id),
                  { shouldDirty: true },
                );
              }}
            />
          )}
        </Section>

        <Section
          id="seo"
          title="Search engines"
          text="Optional. Left empty, Google is shown the product name and summary."
        >
          <Field
            label="Page title"
            htmlFor="seoTitle"
            hint={`${(seoTitle ?? '').length} of 70 characters`}
            error={err(errors, 'seoTitle')}
          >
            <Input
              id="seoTitle"
              maxLength={70}
              {...register('seoTitle')}
              aria-describedby="seoTitle-note"
              placeholder={name}
            />
          </Field>
          <Field
            label="Description"
            htmlFor="seoDescription"
            hint={`${(seoDescription ?? '').length} of 160 characters`}
            error={err(errors, 'seoDescription')}
          >
            <Textarea
              id="seoDescription"
              rows={3}
              maxLength={160}
              {...register('seoDescription')}
              aria-describedby="seoDescription-note"
              className="min-h-24"
              placeholder={summary}
            />
          </Field>
          <figure className="grid gap-1 rounded-card bg-white p-4 font-[arial,sans-serif]">
            <figcaption className="sr-only">Preview of the Google result</figcaption>
            <span className="text-[#202124] type-small">shamimautos.com › product › {slug || '…'}</span>
            <span className="truncate text-[#1a0dab] type-body-lg">
              {(seoTitle || name || 'Product name') + ' | Shamim Autos'}
            </span>
            <span className="line-clamp-2 text-[#4d5156] type-small">
              {seoDescription || summary || 'The summary or description shows here.'}
            </span>
          </figure>
        </Section>
      </div>

      <aside className="grid content-start gap-4 xl:sticky xl:top-24 xl:self-start">
        <section
          aria-labelledby="publish-title"
          className="grid gap-4 rounded-card border border-line bg-surface p-4"
        >
          <h2 id="publish-title" className="type-h4">
            Visibility
          </h2>
          <Field
            label="Status"
            htmlFor="status"
            hint={
              status === 'ACTIVE'
                ? 'Shown in the shop.'
                : status === 'DRAFT'
                  ? 'Only staff can see it.'
                  : 'Hidden, kept for records.'
            }
          >
            <select id="status" {...register('status')} aria-describedby="status-note" className={select}>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </Field>
          <Controller
            control={control}
            name="isFeatured"
            render={({ field }) => (
              <Switch
                label="Featured on the home page"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
          {meta?.isDemo && <Tag>Demo product</Tag>}
          {meta?.deleted && <Tag tone="bad">Deleted: restore it from the products list</Tag>}
        </section>
        <nav
          aria-label="Form sections"
          className="hidden rounded-card border border-line bg-surface p-2 xl:block"
        >
          <ul className="grid">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-control px-3 py-2 text-muted type-small hover:bg-hover hover:text-fg"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-header border-t border-line bg-carbon/95 backdrop-blur-md lg:left-[var(--admin-sidebar,0px)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <p className="mr-auto flex items-center gap-2 type-small" role="status">
            <span aria-hidden className={cn('size-2 rounded-pill', isDirty ? 'bg-warn-ink' : 'bg-neon')} />
            {isDirty ? 'Unsaved changes' : initial.id ? 'All changes saved' : 'New product'}
          </p>
          {meta && !meta.deleted && status === 'ACTIVE' && (
            <Button variant="ghost" size="sm" asChild>
              <a href={`/product/${meta.slug}`} target="_blank" rel="noopener">
                <ExternalLink aria-hidden className="size-4" /> View in shop
              </a>
            </Button>
          )}
          {initial.id && (
            <Button
              variant="secondary"
              size="sm"
              loading={copying}
              disabled={isDirty}
              title={isDirty ? 'Save first' : undefined}
              onClick={() =>
                startCopy(async () => {
                  const result = await duplicateProductAction(initial.id!);
                  if (!result.ok) return void toast.error(result.message);
                  toast.success('Copied as a draft. You are now editing the copy.');
                  router.push(`/admin/products/${result.id}`);
                })
              }
            >
              <Copy aria-hidden className="size-4" /> Duplicate
            </Button>
          )}
          <Button type="submit" size="sm" loading={saving} disabled={!isDirty && Boolean(initial.id)}>
            {initial.id ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </div>
    </form>
  );
}

function VariantRow({
  index,
  form,
  canSeeCost,
  canRemove,
  onRemove,
}: {
  index: number;
  form: ReturnType<typeof useForm<ProductInput>>;
  canSeeCost: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const [showSale, setShowSale] = useState(Boolean(form.getValues(`variants.${index}.salePrice`)));
  const [price, sale, cost] = useWatch({
    control,
    name: [`variants.${index}.price`, `variants.${index}.salePrice`, `variants.${index}.cost`],
  });
  const p = `variants.${index}` as const;
  const id = (key: string) => `v${index}-${key}`;
  const field = (key: string, label: string, props: Record<string, unknown> = {}, hint?: string) => (
    <Field label={label} htmlFor={id(key)} hint={hint} error={err(errors, `${p}.${key}`)}>
      <Input
        id={id(key)}
        {...register(`${p}.${key}` as never)}
        aria-invalid={err(errors, `${p}.${key}`) ? true : undefined}
        aria-describedby={`${id(key)}-note`}
        className="h-11"
        {...props}
      />
    </Field>
  );
  const pricePaisa = parseRupees(String(price ?? ''));
  const salePaisa = parseRupees(String(sale ?? ''));
  const costPaisa = parseRupees(String(cost ?? ''));
  const selling = salePaisa ?? pricePaisa;
  const margin =
    canSeeCost && selling && costPaisa ? Math.round(((selling - costPaisa) / selling) * 100) : null;

  return (
    <li className="@container grid gap-4 rounded-card border border-line bg-raised p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-display font-bold">Option {index + 1}</h3>
        <Controller
          control={control}
          name={`${p}.isActive`}
          render={({ field: active }) => (
            <Switch label="Available in the shop" checked={active.value} onCheckedChange={active.onChange} />
          )}
        />
        {canRemove && (
          <Button variant="ghost" size="sm" onClick={onRemove} className="ml-auto">
            <Trash2 aria-hidden className="size-4" /> Remove
          </Button>
        )}
      </div>
      <div className="grid gap-4 @xl:grid-cols-3">
        {field('name', 'Option name', { placeholder: 'Standard' })}
        {field('sku', 'SKU', { className: 'h-11 font-mono', autoCapitalize: 'characters' })}
        {field('partNumber', 'OEM or part number', { className: 'h-11 font-mono' }, 'Optional')}
      </div>
      <div className="grid gap-4 @xl:grid-cols-3">
        {field('price', 'Price (Rs)', { inputMode: 'decimal', placeholder: '12500' })}
        {canSeeCost &&
          field(
            'cost',
            'Cost price (Rs)',
            { inputMode: 'decimal' },
            margin !== null ? `Margin ${margin}%` : 'Only owners and managers see this.',
          )}
        <div className="grid content-end">
          {!showSale && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSale(true)}
              className="justify-self-start"
            >
              <Plus aria-hidden className="size-4" /> Add a sale price
            </Button>
          )}
        </div>
      </div>
      {showSale && (
        <fieldset className="grid gap-4 rounded-control border border-line p-3 @xl:grid-cols-3">
          <legend className="px-1 font-medium type-small">Sale</legend>
          {field(
            'salePrice',
            'Sale price (Rs)',
            { inputMode: 'decimal' },
            pricePaisa && salePaisa && salePaisa < pricePaisa
              ? `${Math.round(((pricePaisa - salePaisa) / pricePaisa) * 100)}% off ${formatPaisa(pricePaisa)}`
              : undefined,
          )}
          {field('saleStartsAt', 'Starts', { type: 'datetime-local' }, 'Empty: straight away')}
          {field('saleEndsAt', 'Ends', { type: 'datetime-local' }, 'Empty: until you remove it')}
        </fieldset>
      )}
      <div className="grid gap-4 @xl:grid-cols-3">
        {field('stock', 'In stock', { inputMode: 'numeric' }, 'Changes are saved in the stock history.')}
        {field('lowStockAt', 'Low-stock alert at', { inputMode: 'numeric' })}
        {field('weightGrams', 'Weight (grams)', { inputMode: 'numeric' }, 'Optional, for courier rates.')}
      </div>
    </li>
  );
}
