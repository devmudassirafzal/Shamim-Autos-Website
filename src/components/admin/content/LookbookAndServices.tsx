'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Controller } from 'react-hook-form';
import {
  deleteLookbookAction,
  deleteOfferingAction,
  deletePackageAction,
  lookbookAction,
  offeringAction,
  packageAction,
  serviceAction,
} from '@/actions/admin-content';
import { PictureField } from '@/components/admin/PictureField';
import { type PickableProduct, ProductPicker } from '@/components/admin/ProductPicker';
import { Tag } from '@/components/admin/ui';
import { useUnsavedGuard } from '@/components/admin/useUnsavedGuard';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { slugify } from '@/lib/content';
import { formatPaisa } from '@/lib/money';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  type LookbookInput,
  lookbookSchema,
  type OfferingInput,
  offeringSchema,
  type PackageInput,
  packageSchema,
  type ServiceInput,
  serviceSchema,
} from '@/schemas/admin-content';
import { FormButtons, InlineList } from './InlineList';

/* ---------- Lookbook ---------- */

export function LookbookForm({
  itemId,
  initial,
  products,
}: {
  itemId: string | null;
  initial: LookbookInput;
  products: PickableProduct[];
}) {
  const router = useRouter();
  const [slugTouched, setSlugTouched] = useState(Boolean(itemId));
  const [removing, startRemove] = useTransition();
  const { form, submit, message, pending } = useActionForm({
    schema: lookbookSchema,
    defaultValues: initial,
    action: (values) => lookbookAction(itemId, values),
    onDone: (current, result) => {
      current.reset(current.getValues());
      toast.success('Look saved.');
      if (!itemId) router.push(`/admin/content/lookbook/${result.id}`);
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending && !removing);
  const title = form.watch('title');
  useEffect(() => {
    // A new item's address follows its title until staff edit the address themselves.
    if (!slugTouched) form.setValue('slug', slugify(title), { shouldDirty: true });
  }, [title, slugTouched, form]);
  const media = form.watch('mediaUrls');

  const remove = () => {
    if (!itemId || !window.confirm('Delete this look? This cannot be undone.')) return;
    startRemove(async () => {
      const result = await deleteLookbookAction(itemId);
      if (!result.ok) return toast.error(result.message);
      form.reset(form.getValues());
      toast.success('Look deleted.');
      router.push('/admin/content/lookbook');
      router.refresh();
    });
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="title" label="Title" placeholder="Civic X full ambient kit" />
        <TextField
          form={form}
          name="slug"
          label="Address"
          hint="The end of the link: /lookbook/…"
          spellCheck={false}
          onInput={() => setSlugTouched(true)}
        />
        <TextField form={form} name="vehicle" label="Car" placeholder="Honda Civic 2020" />
        <TextField form={form} name="sortOrder" inputMode="numeric" label="Order" hint="Lower first." />
      </div>
      <Field
        label="What was done"
        htmlFor="look-description"
        error={form.formState.errors.description?.message}
      >
        <Textarea id="look-description" rows={4} className="min-h-28" {...form.register('description')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="coverUrl"
          render={({ field, fieldState }) => (
            <PictureField
              label="Main picture (after)"
              folder="content"
              wide
              value={field.value}
              onChange={(url) => field.onChange(url ?? '')}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="beforeUrl"
          render={({ field, fieldState }) => (
            <PictureField
              label="Before picture"
              hint="Optional. Shows a before and after slider."
              folder="content"
              wide
              value={field.value}
              onChange={(url) => field.onChange(url ?? '')}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>
      <div className="grid gap-3">
        <span className="font-medium type-small">More pictures</span>
        <div className="grid gap-4 sm:grid-cols-2">
          {media.map((url, index) => (
            <PictureField
              key={`${index}-${url}`}
              label={`Picture ${index + 1}`}
              folder="content"
              value={url}
              onChange={(next) =>
                form.setValue(
                  'mediaUrls',
                  next
                    ? media.map((item, at) => (at === index ? next : item))
                    : media.filter((_, at) => at !== index),
                  { shouldDirty: true },
                )
              }
            />
          ))}
        </div>
        {media.length < 12 && (
          <PictureField
            label="Add a picture"
            folder="content"
            value=""
            onChange={(url) => url && form.setValue('mediaUrls', [...media, url], { shouldDirty: true })}
          />
        )}
      </div>
      <Controller
        control={form.control}
        name="productIds"
        render={({ field }) => (
          <ProductPicker
            label="Shop this look"
            hint="Products used on this car. Up to 12."
            products={products}
            value={field.value}
            onChange={field.onChange}
            max={12}
          />
        )}
      />
      <Field label="Status" htmlFor="look-status">
        <select
          id="look-status"
          className={cn(controlClasses, 'h-12 px-3 type-body sm:max-w-xs')}
          {...form.register('status')}
        >
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </Field>
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {itemId ? 'Save look' : 'Create look'}
        </Button>
        {itemId && (
          <Button type="button" variant="ghost" onClick={remove} loading={removing}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}

/* ---------- Services ---------- */

export function ServiceForm({ serviceId, initial }: { serviceId: string; initial: ServiceInput }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: serviceSchema,
    defaultValues: initial,
    action: (values) => serviceAction(serviceId, values),
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('Service saved.');
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField form={form} name="name" label="Name" />
        <TextField
          form={form}
          name="fromPrice"
          inputMode="decimal"
          label="From (Rs)"
          hint="Optional starting price."
        />
        <TextField form={form} name="durationMinutes" inputMode="numeric" label="Usual time (minutes)" />
      </div>
      <Field label="Summary" htmlFor="service-summary" error={form.formState.errors.summary?.message}>
        <Textarea id="service-summary" rows={3} className="min-h-24" {...form.register('summary')} />
      </Field>
      <Controller
        control={form.control}
        name="imageUrl"
        render={({ field, fieldState }) => (
          <PictureField
            label="Picture"
            folder="content"
            wide
            value={field.value}
            onChange={(url) => field.onChange(url ?? '')}
            error={fieldState.error?.message}
          />
        )}
      />
      <TextField
        form={form}
        name="videoUrl"
        label="Hover video address"
        hint="Optional. A short silent MP4, played on hover on large screens."
      />
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Shown on the site" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        size="sm"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save
      </Button>
    </form>
  );
}

export type PackageRow = {
  id: string;
  name: string;
  description: string | null;
  includes: string[];
  oilBrands: string[];
  pricePaisa: number | null;
  durationMinutes: number | null;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
};

export function PackageList({
  serviceId,
  items,
  oil,
}: {
  serviceId: string;
  items: PackageRow[];
  oil: boolean;
}) {
  return (
    <InlineList
      items={items}
      name={(item) => `the package ${item.name}`}
      addLabel="Add a package"
      empty="No packages. Customers then book the service without choosing one."
      summary={(item) => (
        <>
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {item.name}
            {item.pricePaisa !== null && <span className="tabular-nums">{formatPaisa(item.pricePaisa)}</span>}
            {item.isPopular && <Tag tone="good">Popular</Tag>}
            {!item.isActive && <Tag>Hidden</Tag>}
          </span>
          {item.includes.length > 0 && (
            <span className="line-clamp-1 text-muted">{item.includes.join(' · ')}</span>
          )}
        </>
      )}
      remove={{
        action: (id) => deletePackageAction(serviceId, id),
        confirm: (item) => `Delete the package "${item.name}"? Packages already booked are hidden instead.`,
        done: 'Package removed.',
      }}
      form={(item, close) => (
        <PackageForm
          serviceId={serviceId}
          id={item?.id ?? null}
          close={close}
          oil={oil}
          initial={{
            name: item?.name ?? '',
            description: item?.description ?? '',
            includes: item?.includes.join('\n') ?? '',
            oilBrands: item?.oilBrands.join(', ') ?? '',
            price: item?.pricePaisa ? String(item.pricePaisa / 100) : '',
            durationMinutes: item?.durationMinutes ? String(item.durationMinutes) : '',
            isPopular: item?.isPopular ?? false,
            isActive: item?.isActive ?? true,
            sortOrder: String(item?.sortOrder ?? items.length),
          }}
        />
      )}
    />
  );
}

function PackageForm({
  serviceId,
  id,
  initial,
  close,
  oil,
}: {
  serviceId: string;
  id: string | null;
  initial: PackageInput;
  close: () => void;
  oil: boolean;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: packageSchema,
    defaultValues: initial,
    action: (values) => packageAction(serviceId, id, values),
    onDone: () => {
      toast.success('Package saved.');
      close();
      router.refresh();
    },
  });
  const key = id ?? 'new';
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField form={form} name="name" label="Name" />
        <TextField
          form={form}
          name="price"
          inputMode="decimal"
          label="Price (Rs)"
          hint="Empty shows “Ask for price”."
        />
        <TextField
          form={form}
          name="durationMinutes"
          inputMode="numeric"
          label="Minutes"
          hint="Empty uses the service's."
        />
      </div>
      <TextField form={form} name="description" label="Short description" />
      <Field
        label="What's included"
        htmlFor={`includes-${key}`}
        hint="One per line."
        error={form.formState.errors.includes?.message}
      >
        <Textarea id={`includes-${key}`} rows={4} className="min-h-28" {...form.register('includes')} />
      </Field>
      {oil && <TextField form={form} name="oilBrands" label="Oil brands" hint="Separated by commas." />}
      <TextField
        form={form}
        name="sortOrder"
        inputMode="numeric"
        label="Order"
        hint="Lower first."
        className="sm:max-w-40"
      />
      <Controller
        control={form.control}
        name="isPopular"
        render={({ field }) => (
          <Switch label="Mark as most popular" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Shown on the site" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <FormButtons pending={pending} onCancel={close} />
    </form>
  );
}

export type OfferingRow = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
};

/** The kinds of job a service covers, listed on its page. */
export function OfferingList({ serviceId, items }: { serviceId: string; items: OfferingRow[] }) {
  return (
    <InlineList
      items={items}
      name={(item) => item.name}
      addLabel="Add a job type"
      empty="No job types listed."
      summary={(item) => (
        <>
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {item.name}
            {!item.isActive && <Tag>Hidden</Tag>}
          </span>
          {item.description && <span className="line-clamp-1 text-muted">{item.description}</span>}
        </>
      )}
      remove={{
        action: (id) => deleteOfferingAction(serviceId, id),
        confirm: (item) => `Delete "${item.name}"?`,
        done: 'Job type deleted.',
      }}
      form={(item, close) => (
        <OfferingForm
          serviceId={serviceId}
          id={item?.id ?? null}
          close={close}
          initial={{
            name: item?.name ?? '',
            description: item?.description ?? '',
            isActive: item?.isActive ?? true,
            sortOrder: String(item?.sortOrder ?? items.length),
          }}
        />
      )}
    />
  );
}

function OfferingForm({
  serviceId,
  id,
  initial,
  close,
}: {
  serviceId: string;
  id: string | null;
  initial: OfferingInput;
  close: () => void;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: offeringSchema,
    defaultValues: initial,
    action: (values) => offeringAction(serviceId, id, values),
    onDone: () => {
      toast.success('Job type saved.');
      close();
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <TextField form={form} name="name" label="Job" placeholder="Shaft and bush turning" />
        <TextField form={form} name="sortOrder" inputMode="numeric" label="Order" />
      </div>
      <TextField form={form} name="description" label="Short description" />
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Shown on the site" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <FormButtons pending={pending} onCancel={close} />
    </form>
  );
}
