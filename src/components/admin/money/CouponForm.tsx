'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { couponAction, deleteCouponAction } from '@/actions/admin-money';
import { ProductPicker } from '@/components/admin/ProductPicker';
import { useUnsavedGuard } from '@/components/admin/useUnsavedGuard';
import { Button } from '@/components/ui/button';
import { Checkbox, Switch } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { type CouponInput, couponSchema } from '@/schemas/admin-money';

type Targets = {
  categories: { id: string; name: string; depth: number }[];
  products: { id: string; name: string; sku: string }[];
};

const TYPES = [
  { value: 'PERCENT', label: 'Percent off' },
  { value: 'FIXED', label: 'Rupees off' },
  { value: 'FREE_SHIPPING', label: 'Free delivery' },
] as const;

export function CouponForm({
  couponId,
  initial,
  targets,
  usedCount = 0,
}: {
  couponId: string | null;
  initial: CouponInput;
  targets: Targets;
  usedCount?: number;
}) {
  const router = useRouter();
  const [removing, startRemove] = useTransition();
  const { form, submit, message, pending } = useActionForm({
    schema: couponSchema,
    defaultValues: initial,
    action: (values) => couponAction(couponId, values),
    onDone: (current, result) => {
      current.reset(current.getValues());
      toast.success(couponId ? 'Coupon saved.' : 'Coupon created.');
      router.push(couponId ? '/admin/coupons' : `/admin/coupons/${result.id}`);
      router.refresh();
    },
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  const type = useWatch({ control: form.control, name: 'type' });

  const remove = () => {
    if (!couponId) return;
    const text = usedCount
      ? 'This code was used on orders, so it will be switched off and kept. Continue?'
      : 'Delete this coupon? This cannot be undone.';
    if (!window.confirm(text)) return;
    startRemove(async () => {
      const result = await deleteCouponAction(couponId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      form.reset(form.getValues());
      toast.success(result.outcome === 'deleted' ? 'Coupon deleted.' : 'Coupon switched off.');
      router.push('/admin/coupons');
      router.refresh();
    });
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          form={form}
          name="code"
          label="Code"
          hint="What customers type. Letters, numbers and dashes."
          autoCapitalize="characters"
          spellCheck={false}
          className="[&_input]:font-mono [&_input]:uppercase"
        />
        <TextField
          form={form}
          name="description"
          label="Note for staff"
          hint="Optional. Customers never see it."
        />
      </div>

      <fieldset className="grid gap-3">
        <legend className="mb-2 font-medium type-small">Discount</legend>
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of discount">
              {TYPES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={field.value === item.value}
                  onClick={() => field.onChange(item.value)}
                  className={cn(
                    'inline-flex h-10 items-center rounded-pill border px-4 transition-colors duration-fast type-small',
                    field.value === item.value
                      ? 'border-neon-deep bg-neon text-void'
                      : 'border-line-strong hover:border-fg',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        />
        {type !== 'FREE_SHIPPING' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              form={form}
              name="value"
              inputMode={type === 'PERCENT' ? 'numeric' : 'decimal'}
              label={type === 'PERCENT' ? 'Percent off' : 'Rupees off'}
              hint={type === 'PERCENT' ? 'A whole number, like 10.' : 'Like 500.'}
            />
            {type === 'PERCENT' && (
              <TextField
                form={form}
                name="maxDiscount"
                inputMode="decimal"
                label="Largest discount (Rs)"
                hint="Optional cap, like 2000."
              />
            )}
          </div>
        )}
        {type === 'FREE_SHIPPING' && (
          <p className="text-muted type-small">
            Courier delivery is free. Cash on Delivery fees still apply.
          </p>
        )}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 font-medium type-small">Limits</legend>
        <TextField
          form={form}
          name="minOrder"
          inputMode="decimal"
          label="Minimum order (Rs)"
          hint="Optional."
        />
        <TextField
          form={form}
          name="usageLimit"
          inputMode="numeric"
          label="Total uses"
          hint="Empty for no limit."
        />
        <TextField
          form={form}
          name="perCustomerLimit"
          inputMode="numeric"
          label="Uses per customer"
          hint="Counted by mobile number."
        />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-medium type-small">Dates (Pakistan time)</legend>
        <TextField
          form={form}
          name="startsAt"
          type="datetime-local"
          label="Starts"
          hint="Empty starts now."
        />
        <TextField form={form} name="endsAt" type="datetime-local" label="Ends" hint="Empty never ends." />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 font-medium type-small">Only for some items</legend>
        <p className="-mt-2 text-muted type-small">
          Leave both empty for the whole cart. Otherwise the discount counts only the chosen categories (with
          their subcategories) and products. The minimum order still counts the whole cart.
        </p>
        <Controller
          control={form.control}
          name="categoryIds"
          render={({ field }) => (
            <Field label="Categories" htmlFor="coupon-categories">
              <div
                id="coupon-categories"
                className="grid max-h-64 gap-x-4 overflow-y-auto rounded-control border border-line p-3 sm:grid-cols-2"
              >
                {targets.categories.map((category) => (
                  <div key={category.id} style={{ paddingInlineStart: `${category.depth * 16}px` }}>
                    <Checkbox
                      label={category.name}
                      checked={field.value.includes(category.id)}
                      onCheckedChange={(checked) =>
                        field.onChange(
                          checked
                            ? [...field.value, category.id]
                            : field.value.filter((id: string) => id !== category.id),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="productIds"
          render={({ field }) => (
            <ProductPicker
              label="Products"
              products={targets.products}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </fieldset>

      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Switched on" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />

      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          {couponId ? 'Save coupon' : 'Create coupon'}
        </Button>
        {couponId && (
          <Button type="button" variant="ghost" onClick={remove} loading={removing}>
            {usedCount ? 'Switch off' : 'Delete'}
          </Button>
        )}
      </div>
    </form>
  );
}
