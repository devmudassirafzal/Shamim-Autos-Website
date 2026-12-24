'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Controller, type FieldArrayPath, useFieldArray, useWatch } from 'react-hook-form';
import { homeAction } from '@/actions/admin-content';
import { PictureField } from '@/components/admin/PictureField';
import { useUnsavedGuard } from '@/components/admin/useUnsavedGuard';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { type HomeInput, homeSchema } from '@/lib/content';
import { toast } from '@/lib/toast';

type Category = { id: string; name: string; depth: number };

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-line pt-6 first:border-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div className="grid gap-1">
        <h2 className="type-h4">{title}</h2>
        {text && <p className="text-muted type-small">{text}</p>}
      </div>
      {children}
    </fieldset>
  );
}

export function HomeEditor({ initial, categories }: { initial: HomeInput; categories: Category[] }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: homeSchema,
    defaultValues: initial,
    action: homeAction,
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('Home page saved. It is live now.');
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  const trust = useFieldArray({ control: form.control, name: 'trust' as FieldArrayPath<HomeInput> });
  const counters = useFieldArray({ control: form.control, name: 'counters' as FieldArrayPath<HomeInput> });
  const brands = useFieldArray({ control: form.control, name: 'brands' as FieldArrayPath<HomeInput> });
  const featured = useWatch({ control: form.control, name: 'featuredCategoryIds' });
  const nameOf = new Map(categories.map((category) => [category.id, category.name]));

  const setFeatured = (next: string[]) => form.setValue('featuredCategoryIds', next, { shouldDirty: true });
  const move = (index: number, by: number) => {
    const next = [...featured];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    setFeatured(next);
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <Section title="Hero" text="The first thing visitors see.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="hero.line1" label="Headline, first line" />
          <TextField form={form} name="hero.line2" label="Headline, second line (glowing)" />
        </div>
        <TextField form={form} name="hero.text" label="Sub-headline" />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField form={form} name="hero.primaryLabel" label="Main button" />
          <TextField form={form} name="hero.primaryHref" label="Main button goes to" placeholder="/shop" />
          <TextField form={form} name="hero.whatsappLabel" label="WhatsApp button" hint="Empty hides it." />
        </div>
        <Controller
          control={form.control}
          name="hero.posterUrl"
          render={({ field, fieldState }) => (
            <PictureField
              label="Poster picture"
              hint="Behind the headline. Phones and slow connections see only this."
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
          name="hero.videoUrl"
          label="Background video address"
          hint="Optional. A short silent MP4 from Cloudinary, under 4 MB. Plays on large screens only."
          placeholder="https://res.cloudinary.com/…/hero.mp4"
        />
      </Section>

      <Section title="Trust strip" text="Short promises under the hero. Up to 6.">
        {trust.fields.map((field, index) => (
          <div
            key={field.id}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-start"
          >
            <TextField form={form} name={`trust.${index}.title`} label={`Item ${index + 1}`} />
            <TextField form={form} name={`trust.${index}.text`} label="Text" />
            <RemoveButton label={`Remove item ${index + 1}`} onClick={() => trust.remove(index)} />
          </div>
        ))}
        {trust.fields.length < 6 && (
          <AddButton onClick={() => trust.append({ title: '', text: '' })}>Add an item</AddButton>
        )}
      </Section>

      <Section title="Featured categories" text="Tick the categories to show, then put them in order.">
        {featured.length > 0 && (
          <ol className="grid gap-2">
            {featured.map((id, index) => (
              <li
                key={id}
                className="flex items-center justify-between gap-2 rounded-control border border-line px-3 py-1"
              >
                <span className="type-small">
                  {index + 1}. {nameOf.get(id) ?? 'Removed category'}
                </span>
                <span className="flex">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move ${nameOf.get(id)} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move ${nameOf.get(id)} down`}
                    disabled={index === featured.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="grid max-h-64 gap-x-4 overflow-y-auto rounded-control border border-line p-3 sm:grid-cols-2">
          {categories.map((category) => (
            <div key={category.id} style={{ paddingInlineStart: `${category.depth * 16}px` }}>
              <Checkbox
                label={category.name}
                checked={featured.includes(category.id)}
                disabled={!featured.includes(category.id) && featured.length >= 12}
                onCheckedChange={(checked) =>
                  setFeatured(
                    checked ? [...featured, category.id] : featured.filter((item) => item !== category.id),
                  )
                }
              />
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Counters"
        text="Numbers that count up, like 15,000 parts in stock. Up to 4; none hides the row."
      >
        {counters.fields.map((field, index) => (
          <div
            key={field.id}
            className="grid gap-3 sm:grid-cols-[8rem_5rem_minmax(0,1fr)_auto] sm:items-start"
          >
            <TextField form={form} name={`counters.${index}.value`} label="Number" inputMode="numeric" />
            <TextField form={form} name={`counters.${index}.suffix`} label="After it" placeholder="+" />
            <TextField
              form={form}
              name={`counters.${index}.label`}
              label="Label"
              placeholder="Parts in stock"
            />
            <RemoveButton label={`Remove counter ${index + 1}`} onClick={() => counters.remove(index)} />
          </div>
        ))}
        {counters.fields.length < 4 && (
          <AddButton onClick={() => counters.append({ value: '', suffix: '', label: '' })}>
            Add a counter
          </AddButton>
        )}
      </Section>

      <Section
        title="Brand logos"
        text="The moving row of brands you stock. Logos look best as white on transparent PNG."
      >
        {brands.fields.map((field, index) => (
          <div
            key={field.id}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
          >
            <TextField form={form} name={`brands.${index}.name`} label="Brand" />
            <Controller
              control={form.control}
              name={`brands.${index}.logoUrl`}
              render={({ field: picture, fieldState }) => (
                <PictureField
                  label="Logo"
                  folder="content"
                  value={picture.value}
                  onChange={(url) => picture.onChange(url ?? '')}
                  error={fieldState.error?.message}
                />
              )}
            />
            <RemoveButton label={`Remove brand ${index + 1}`} onClick={() => brands.remove(index)} />
          </div>
        ))}
        {brands.fields.length < 24 && (
          <AddButton onClick={() => brands.append({ name: '', logoUrl: '' })}>Add a brand</AddButton>
        )}
      </Section>

      <Section
        title="Final call to action"
        text="The last band before the footer. An empty headline hides it."
      >
        <TextField form={form} name="finalCta.headline" label="Headline" />
        <TextField form={form} name="finalCta.text" label="Text" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="finalCta.buttonLabel" label="Button" />
          <TextField
            form={form}
            name="finalCta.buttonHref"
            label="Button goes to"
            hint="Empty opens WhatsApp."
            placeholder="/services"
          />
        </div>
      </Section>

      {message && <FormMessage>{message}</FormMessage>}
      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5">
        <Button type="submit" loading={pending} disabled={!form.formState.isDirty}>
          Save and publish
        </Button>
        {form.formState.isDirty && <span className="text-muted type-small">Unsaved changes</span>}
      </div>
    </form>
  );
}

const AddButton = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <Button type="button" size="sm" variant="secondary" className="justify-self-start" onClick={onClick}>
    <Plus aria-hidden /> {children}
  </Button>
);

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button
    type="button"
    size="icon-sm"
    variant="ghost"
    aria-label={label}
    className="sm:mt-7"
    onClick={onClick}
  >
    <Trash2 aria-hidden />
  </Button>
);
