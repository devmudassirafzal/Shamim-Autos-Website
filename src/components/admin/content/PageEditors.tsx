'use client';

import { Plus, Trash2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, useTransition } from 'react';
import { Controller, type FieldArrayPath, useFieldArray } from 'react-hook-form';
import { aboutAction, blogAction, deleteBlogAction, policyAction } from '@/actions/admin-content';
import { PictureField } from '@/components/admin/PictureField';
import { useUnsavedGuard } from '@/components/admin/useUnsavedGuard';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { Skeleton } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { aboutSchema, slugify } from '@/lib/content';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { type BlogInput, blogSchema, type PolicyInput, policySchema } from '@/schemas/admin-content';
import type { z } from 'zod';

const RichTextEditor = dynamic(() => import('../products/RichTextEditor'), {
  ssr: false,
  loading: () => <Skeleton className="h-60 w-full" />,
});

type AboutInput = z.input<typeof aboutSchema>;

export function AboutEditor({ initial }: { initial: AboutInput }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: aboutSchema,
    defaultValues: initial,
    action: aboutAction,
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('About page saved.');
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  const sections = useFieldArray({ control: form.control, name: 'sections' as FieldArrayPath<AboutInput> });
  const timeline = useFieldArray({ control: form.control, name: 'timeline' as FieldArrayPath<AboutInput> });

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <Field label="Introduction" htmlFor="about-intro" error={form.formState.errors.intro?.message}>
        <Textarea id="about-intro" rows={3} className="min-h-24" {...form.register('intro')} />
      </Field>

      <fieldset className="grid gap-4">
        <legend className="mb-2 type-h4">Sections</legend>
        {sections.fields.map((field, index) => (
          <div key={field.id} className="grid gap-3 rounded-control border border-line p-3">
            <div className="flex items-end gap-2">
              <TextField
                form={form}
                name={`sections.${index}.title`}
                label={`Section ${index + 1} heading`}
                className="flex-1"
              />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove section ${index + 1}`}
                onClick={() => sections.remove(index)}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
            <Field
              label="Text"
              htmlFor={`section-${index}`}
              hint="Leave an empty line between paragraphs."
              error={form.formState.errors.sections?.[index]?.body?.message}
            >
              <Textarea
                id={`section-${index}`}
                rows={5}
                className="min-h-32"
                {...form.register(`sections.${index}.body`)}
              />
            </Field>
          </div>
        ))}
        {sections.fields.length < 8 && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="justify-self-start"
            onClick={() => sections.append({ title: '', body: '' })}
          >
            <Plus aria-hidden /> Add a section
          </Button>
        )}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 type-h4">Timeline</legend>
        {timeline.fields.map((field, index) => (
          <div
            key={field.id}
            className="grid gap-3 sm:grid-cols-[6rem_minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-start"
          >
            <TextField form={form} name={`timeline.${index}.year`} label="Year" inputMode="numeric" />
            <TextField form={form} name={`timeline.${index}.title`} label="What happened" />
            <TextField form={form} name={`timeline.${index}.text`} label="More detail" />
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={`Remove timeline entry ${index + 1}`}
              className="sm:mt-7"
              onClick={() => timeline.remove(index)}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        {timeline.fields.length < 20 && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="justify-self-start"
            onClick={() => timeline.append({ year: '', title: '', text: '' })}
          >
            <Plus aria-hidden /> Add a year
          </Button>
        )}
      </fieldset>

      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save and publish
      </Button>
    </form>
  );
}

export function PolicyEditor({ slug, initial }: { slug: string; initial: PolicyInput }) {
  const router = useRouter();
  const bodyId = useId();
  const { form, submit, message, pending } = useActionForm({
    schema: policySchema,
    defaultValues: initial,
    action: (values) => policyAction(slug, values),
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('Page saved.');
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      <TextField form={form} name="title" label="Title" />
      <div className="grid gap-2">
        <span id={`${bodyId}-label`} className="font-medium type-small">
          Text
        </span>
        <Controller
          control={form.control}
          name="body"
          render={({ field }) => (
            <RichTextEditor
              id={bodyId}
              value={field.value}
              onChange={field.onChange}
              labelledBy={`${bodyId}-label`}
            />
          )}
        />
      </div>
      <Controller
        control={form.control}
        name="isPublished"
        render={({ field, fieldState }) => (
          <div className="grid gap-1">
            <Switch label="Published on the site" checked={field.value} onCheckedChange={field.onChange} />
            {fieldState.error && <p className="text-signal-text type-small">{fieldState.error.message}</p>}
          </div>
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save
      </Button>
    </form>
  );
}

export function BlogForm({ postId, initial }: { postId: string | null; initial: BlogInput }) {
  const router = useRouter();
  const bodyId = useId();
  const [slugTouched, setSlugTouched] = useState(Boolean(postId));
  const [removing, startRemove] = useTransition();
  const { form, submit, message, pending } = useActionForm({
    schema: blogSchema,
    defaultValues: initial,
    action: (values) => blogAction(postId, values),
    onDone: (current, result) => {
      current.reset(current.getValues());
      toast.success('Post saved.');
      if (!postId) router.push(`/admin/content/blog/${result.id}`);
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending && !removing);
  const title = form.watch('title');
  useEffect(() => {
    // A new item's address follows its title until staff edit the address themselves.
    if (!slugTouched) form.setValue('slug', slugify(title), { shouldDirty: true });
  }, [title, slugTouched, form]);
  const status = form.watch('status');

  const remove = () => {
    if (!postId || !window.confirm('Delete this post? This cannot be undone.')) return;
    startRemove(async () => {
      const result = await deleteBlogAction(postId);
      if (!result.ok) return toast.error(result.message);
      form.reset(form.getValues());
      toast.success('Post deleted.');
      router.push('/admin/content/blog');
      router.refresh();
    });
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start"
    >
      <div className="grid gap-5">
        <TextField form={form} name="title" label="Title" />
        <TextField
          form={form}
          name="slug"
          label="Address"
          hint="The end of the post's link: /blog/…"
          spellCheck={false}
          onInput={() => setSlugTouched(true)}
        />
        <Field
          label="Summary"
          htmlFor="blog-excerpt"
          hint="Shown in the blog list and when the link is shared."
          error={form.formState.errors.excerpt?.message}
        >
          <Textarea id="blog-excerpt" rows={2} className="min-h-20" {...form.register('excerpt')} />
        </Field>
        <div className="grid gap-2">
          <span id={`${bodyId}-label`} className="font-medium type-small">
            Post
          </span>
          <Controller
            control={form.control}
            name="body"
            render={({ field }) => (
              <RichTextEditor
                id={bodyId}
                value={field.value}
                onChange={field.onChange}
                labelledBy={`${bodyId}-label`}
              />
            )}
          />
        </div>
      </div>

      <aside className="grid gap-5 xl:sticky xl:top-20">
        <Field label="Status" htmlFor="blog-status">
          <select
            id="blog-status"
            className={cn(controlClasses, 'h-12 px-3 type-body')}
            {...form.register('status')}
          >
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </Field>
        {status === 'PUBLISHED' && (
          <TextField
            form={form}
            name="publishedAt"
            type="datetime-local"
            label="Publish time (Pakistan)"
            hint="Empty publishes now. A time ahead schedules it."
          />
        )}
        <Controller
          control={form.control}
          name="coverUrl"
          render={({ field, fieldState }) => (
            <PictureField
              label="Cover picture"
              folder="content"
              wide
              value={field.value}
              onChange={(url) => field.onChange(url ?? '')}
              error={fieldState.error?.message}
            />
          )}
        />
        <TextField form={form} name="seoTitle" label="Search title" hint="Optional. Up to 70 characters." />
        <Field
          label="Search description"
          htmlFor="blog-seo"
          hint="Optional. Up to 170 characters."
          error={form.formState.errors.seoDescription?.message}
        >
          <Textarea id="blog-seo" rows={3} className="min-h-20" {...form.register('seoDescription')} />
        </Field>
        {message && <FormMessage>{message}</FormMessage>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending}>
            {postId ? 'Save post' : 'Create post'}
          </Button>
          {postId && (
            <Button type="button" variant="ghost" onClick={remove} loading={removing}>
              Delete
            </Button>
          )}
        </div>
      </aside>
    </form>
  );
}
