'use client';

import { useRouter } from 'next/navigation';
import { Controller } from 'react-hook-form';
import {
  deleteFaqAction,
  deletePromoAction,
  deleteTestimonialAction,
  faqAction,
  promoAction,
  testimonialAction,
} from '@/actions/admin-content';
import { Tag } from '@/components/admin/ui';
import { Switch } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { type FaqInput, faqSchema } from '@/lib/content';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  type PromoInput,
  promoSchema,
  type TestimonialInput,
  testimonialSchema,
} from '@/schemas/admin-content';
import { FormButtons, InlineList } from './InlineList';

const select = cn(controlClasses, 'h-12 px-3 type-body');

/* ---------- Promo banners ---------- */

export type PromoRow = {
  id: string;
  title: string;
  text: string;
  linkLabel: string;
  linkHref: string;
  /** For the form: Pakistan time as typed. */
  startsAt: string;
  endsAt: string;
  /** For the list: words like "Running" or "Starts 1 Jan". */
  state: string;
  live: boolean;
  isPublished: boolean;
  sortOrder: number;
};

export function PromoList({ promos }: { promos: PromoRow[] }) {
  return (
    <InlineList
      items={promos}
      name={(item) => item.title}
      addLabel="Add a banner"
      empty="No banners. Add one for a sale or a new service, with dates if it should start or stop by itself."
      summary={(item) => (
        <>
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {item.title}
            <Tag tone={item.live ? 'good' : 'muted'}>{item.state}</Tag>
          </span>
          {item.text && <span className="block text-muted">{item.text}</span>}
        </>
      )}
      remove={{
        action: deletePromoAction,
        confirm: (item) => `Delete the banner "${item.title}"?`,
        done: 'Banner deleted.',
      }}
      form={(item, close) => (
        <PromoForm
          id={item?.id ?? null}
          close={close}
          initial={
            item
              ? {
                  title: item.title,
                  text: item.text,
                  linkLabel: item.linkLabel,
                  linkHref: item.linkHref,
                  startsAt: item.startsAt,
                  endsAt: item.endsAt,
                  isPublished: item.isPublished,
                  sortOrder: String(item.sortOrder),
                }
              : {
                  title: '',
                  text: '',
                  linkLabel: '',
                  linkHref: '',
                  startsAt: '',
                  endsAt: '',
                  isPublished: true,
                  sortOrder: String(promos.length),
                }
          }
        />
      )}
    />
  );
}

function PromoForm({ id, initial, close }: { id: string | null; initial: PromoInput; close: () => void }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: promoSchema,
    defaultValues: initial,
    action: (values) => promoAction(id, values),
    onDone: () => {
      toast.success('Banner saved.');
      close();
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="title" label="Title" placeholder="Eid lighting sale" />
        <TextField form={form} name="text" label="Text" placeholder="15% off all LED headlights" />
        <TextField
          form={form}
          name="linkLabel"
          label="Link text"
          hint="Optional."
          placeholder="Shop lighting"
        />
        <TextField form={form} name="linkHref" label="Link goes to" placeholder="/shop/decoration/lighting" />
        <TextField
          form={form}
          name="startsAt"
          type="datetime-local"
          label="Starts"
          hint="Empty starts now."
        />
        <TextField form={form} name="endsAt" type="datetime-local" label="Ends" hint="Empty never ends." />
        <TextField form={form} name="sortOrder" inputMode="numeric" label="Order" hint="Lower first." />
      </div>
      <Controller
        control={form.control}
        name="isPublished"
        render={({ field }) => (
          <Switch label="Switched on" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <FormButtons pending={pending} onCancel={close} />
    </form>
  );
}

/* ---------- Testimonials ---------- */

export type TestimonialRow = {
  id: string;
  name: string;
  city: string | null;
  vehicle: string | null;
  quote: string;
  rating: number | null;
  isPublished: boolean;
  sortOrder: number;
};

export function TestimonialList({ items }: { items: TestimonialRow[] }) {
  return (
    <InlineList
      items={items}
      name={(item) => `the review by ${item.name}`}
      addLabel="Add a testimonial"
      empty="No testimonials yet."
      summary={(item) => (
        <>
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {item.name}
            {item.city && <span className="font-normal text-muted">{item.city}</span>}
            {!item.isPublished && <Tag>Hidden</Tag>}
          </span>
          <span className="line-clamp-2 text-muted">“{item.quote}”</span>
        </>
      )}
      remove={{
        action: deleteTestimonialAction,
        confirm: (item) => `Delete ${item.name}'s testimonial?`,
        done: 'Testimonial deleted.',
      }}
      form={(item, close) => (
        <TestimonialForm
          id={item?.id ?? null}
          close={close}
          initial={{
            name: item?.name ?? '',
            city: item?.city ?? '',
            vehicle: item?.vehicle ?? '',
            quote: item?.quote ?? '',
            rating: item?.rating ? (String(item.rating) as TestimonialInput['rating']) : '5',
            isPublished: item?.isPublished ?? true,
            sortOrder: String(item?.sortOrder ?? items.length),
          }}
        />
      )}
    />
  );
}

function TestimonialForm({
  id,
  initial,
  close,
}: {
  id: string | null;
  initial: TestimonialInput;
  close: () => void;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: testimonialSchema,
    defaultValues: initial,
    action: (values) => testimonialAction(id, values),
    onDone: () => {
      toast.success('Testimonial saved.');
      close();
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField form={form} name="name" label="Name" />
        <TextField form={form} name="city" label="City" hint="Optional." />
        <TextField form={form} name="vehicle" label="Car" hint="Optional." />
      </div>
      <Field
        label="What they said"
        htmlFor={`quote-${id ?? 'new'}`}
        error={form.formState.errors.quote?.message}
      >
        <Textarea id={`quote-${id ?? 'new'}`} rows={3} className="min-h-24" {...form.register('quote')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stars" htmlFor={`rating-${id ?? 'new'}`}>
          <select id={`rating-${id ?? 'new'}`} className={select} {...form.register('rating')}>
            <option value="">No stars</option>
            {['5', '4', '3', '2', '1'].map((value) => (
              <option key={value} value={value}>
                {value} star{value === '1' ? '' : 's'}
              </option>
            ))}
          </select>
        </Field>
        <TextField form={form} name="sortOrder" inputMode="numeric" label="Order" hint="Lower first." />
      </div>
      <Controller
        control={form.control}
        name="isPublished"
        render={({ field }) => (
          <Switch label="Show on the site" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <FormButtons pending={pending} onCancel={close} />
    </form>
  );
}

/* ---------- FAQs ---------- */

export type FaqRow = {
  id: string;
  topic: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
};

/** Questions for one topic: a general group or one service. */
export function FaqList({ items, topic }: { items: FaqRow[]; topic: string }) {
  return (
    <InlineList
      items={items}
      name={(item) => `the question "${item.question}"`}
      addLabel="Add a question"
      empty="No questions here yet."
      summary={(item) => (
        <>
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {item.question}
            {!item.isPublished && <Tag>Hidden</Tag>}
          </span>
          <span className="line-clamp-2 text-muted">{item.answer}</span>
        </>
      )}
      remove={{
        action: deleteFaqAction,
        confirm: () => 'Delete this question?',
        done: 'Question deleted.',
      }}
      form={(item, close) => (
        <FaqForm
          id={item?.id ?? null}
          close={close}
          initial={{
            topic,
            question: item?.question ?? '',
            answer: item?.answer ?? '',
            sortOrder: String(item?.sortOrder ?? items.length),
            isPublished: item?.isPublished ?? true,
          }}
        />
      )}
    />
  );
}

function FaqForm({ id, initial, close }: { id: string | null; initial: FaqInput; close: () => void }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: faqSchema,
    defaultValues: initial,
    action: (values) => faqAction(id, values),
    onDone: () => {
      toast.success('Question saved.');
      close();
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField form={form} name="question" label="Question" />
      <Field label="Answer" htmlFor={`answer-${id ?? 'new'}`} error={form.formState.errors.answer?.message}>
        <Textarea id={`answer-${id ?? 'new'}`} rows={4} className="min-h-28" {...form.register('answer')} />
      </Field>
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
        name="isPublished"
        render={({ field }) => (
          <Switch label="Show on the site" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <FormButtons pending={pending} onCancel={close} />
    </form>
  );
}
