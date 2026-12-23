'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, CircleAlert, Landmark, type LucideIcon, Smartphone, Store, Truck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { placeOrderAction } from '@/actions/orders';
import { PaymentAccounts } from '@/components/order/PaymentAccounts';
import { ProofFields } from '@/components/order/ProofFields';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Combobox } from '@/components/ui/combobox';
import { Field, Input, Textarea } from '@/components/ui/field';
import { CITY_OPTIONS, cityFields, OTHER_CITY } from '@/config/cities';
import { site } from '@/config/site';
import { useDeliveryCity } from '@/hooks/use-delivery-city';
import { OFFLINE, showFieldErrors } from '@/lib/action-result';
import { formatPaisa } from '@/lib/money';
import { daysText, isManualPayment, type PaymentMethod } from '@/lib/order-status';
import type { Quote, QuoteRequest } from '@/lib/quote';
import { uploadProof } from '@/lib/upload-proof';
import { type CheckoutData, type CheckoutInput, checkoutSchema } from '@/schemas/checkout';
import { useCart } from '@/stores/cart';
import type { CheckoutViewProps, SavedAddress } from './CheckoutView';
import { ChoiceCard } from './ChoiceCard';
import { OrderSummary } from './OrderSummary';

export type Selection = Pick<QuoteRequest, 'delivery' | 'payment' | 'city'>;

const ICONS: Record<PaymentMethod, LucideIcon> = {
  COD: Banknote,
  JAZZCASH: Smartphone,
  EASYPAISA: Smartphone,
  BANK_TRANSFER: Landmark,
};

const addressValues = (address: SavedAddress) => ({
  name: address.recipient,
  phone: address.phone,
  address: address.line1,
  landmark: address.landmark ?? '',
  ...cityFields(address.city),
});

/**
 * The same key for the same cart and total, even after a reload, so pressing the button again
 * after a lost connection finds the first order instead of making a second one.
 */
function orderKey(content: string): string {
  const saved = sessionStorage.getItem('sa-order-key');
  const [key, forContent] = saved ? (JSON.parse(saved) as [string, string]) : [];
  if (key && forContent === content) return key;
  const fresh = crypto.randomUUID();
  sessionStorage.setItem('sa-order-key', JSON.stringify([fresh, content]));
  return fresh;
}

type CheckoutFormProps = CheckoutViewProps & {
  quote: Quote;
  pending: boolean;
  rememberedCity: string | null;
  onSelection: (selection: Selection) => void;
  onQuote: (quote: Quote) => void;
  onPlaced: () => void;
};

export function CheckoutForm(props: CheckoutFormProps) {
  const { quote, pending, accounts, addresses, account, onSelection } = props;
  const router = useRouter();
  const [, rememberCity] = useDeliveryCity();
  const formRef = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const [addressId, setAddressId] = useState(addresses[0]?.id);
  const [saveAddress, setSaveAddress] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [problem, setProblem] = useState<string>();

  const { register, handleSubmit, control, setValue, setError, formState } = useForm<
    CheckoutInput,
    unknown,
    CheckoutData
  >({
    resolver: zodResolver(checkoutSchema),
    mode: 'onTouched',
    shouldFocusError: false,
    defaultValues: {
      name: account?.name ?? '',
      phone: account?.phone ?? '',
      email: account?.email ?? '',
      delivery: 'COURIER',
      address: '',
      landmark: '',
      notes: '',
      terms: false,
      ...cityFields(props.rememberedCity ?? ''),
      ...(addresses[0] && addressValues(addresses[0])),
    },
  });
  const { errors, isSubmitting } = formState;
  const [delivery, payment, city] = useWatch({ control, name: ['delivery', 'payment', 'city'] });
  const pickup = delivery === 'PICKUP';
  const chosen = quote.payments.find((item) => item.method === payment);
  const manual = payment ? isManualPayment(payment) : false;

  useEffect(() => {
    onSelection({ delivery, payment: payment || undefined, city: city || undefined });
  }, [delivery, payment, city, onSelection]);

  const fieldProps = (name: keyof CheckoutInput, hasHint = false) => ({
    id: `checkout-${name}`,
    'aria-invalid': Boolean(errors[name]) || undefined,
    'aria-describedby': errors[name] || hasHint ? `checkout-${name}-note` : undefined,
    ...register(name),
  });
  const labels = (name: keyof CheckoutInput, label: string, hint?: string) => ({
    label,
    hint,
    htmlFor: `checkout-${name}`,
    error: errors[name]?.message,
  });
  const showFirstError = () =>
    setTimeout(() => {
      const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });

  const place = async (details: CheckoutData) => {
    if (busy.current) return;
    if (chosen?.problem) {
      setError('payment', { message: chosen.problem });
      return void showFirstError();
    }
    busy.current = true;
    setProblem(undefined);
    try {
      const { lines, coupon } = useCart.getState();
      const answer = await placeOrderAction({
        // The checked mobile number and trimmed text, exactly as the server will read them.
        details,
        lines,
        coupon: coupon || undefined,
        expectedTotal: quote.total,
        idempotencyKey: orderKey(JSON.stringify([lines, coupon, quote.total, details.payment])),
        saveAddress,
      });
      if (!answer.ok) {
        setProblem(answer.message);
        showFieldErrors(answer, setError);
        if (answer.quote) props.onQuote(answer.quote);
        return;
      }

      const { number, key, redirectTo } = answer;
      let uploaded = '';
      if (manual && file)
        uploaded = (await uploadProof({ number, key, file, reference })).ok ? '' : '&upload=failed';
      props.onPlaced();
      sessionStorage.removeItem('sa-order-key');
      useCart.getState().clear();
      if (redirectTo) window.location.assign(redirectTo);
      else router.replace(`/order/${number}/thanks?key=${key}${uploaded}`);
    } catch {
      setProblem(OFFLINE);
    } finally {
      busy.current = false;
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
      <OrderSummary quote={quote} pending={pending} city={city === OTHER_CITY ? null : city} />

      <form
        ref={formRef}
        onSubmit={(event) => void handleSubmit(place, showFirstError)(event)}
        noValidate
        className="grid gap-6 lg:col-start-1 lg:row-start-1 lg:gap-8"
      >
        <Step number={1} title="Contact">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field {...labels('name', 'Full name')}>
              <Input autoComplete="name" {...fieldProps('name')} />
            </Field>
            <Field {...labels('phone', 'Mobile number', 'We call or WhatsApp you about your order')}>
              <Input
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="03XX XXXXXXX"
                {...fieldProps('phone', true)}
              />
            </Field>
            <Field
              {...labels('email', 'Email (optional)', 'For your receipt and order updates')}
              className="sm:col-span-2"
            >
              <Input type="email" autoComplete="email" {...fieldProps('email', true)} />
            </Field>
          </div>
        </Step>

        <Step number={2} title="Delivery">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">How do you want to get your order?</legend>
            <ChoiceCard
              title="Home delivery"
              text={
                quote.shipping
                  ? `By courier in about ${daysText(quote.shipping.minDays, quote.shipping.maxDays)}`
                  : 'By courier, all over Pakistan'
              }
              Icon={Truck}
              value="COURIER"
              {...register('delivery')}
            />
            {quote.pickupEnabled && (
              <ChoiceCard
                title="Store pickup"
                text="Free. We message you when it is ready."
                Icon={Store}
                value="PICKUP"
                {...register('delivery')}
              />
            )}
          </fieldset>

          {pickup ? (
            <p className="rounded-card border border-line bg-surface p-4 text-muted type-body">
              {site.address
                ? `Collect it from ${site.address}.`
                : 'We will send you the shop location on WhatsApp when your order is ready to collect.'}
            </p>
          ) : (
            <>
              {addresses.length > 0 && (
                <Field label="Saved addresses" htmlFor="checkout-saved">
                  <select
                    id="checkout-saved"
                    value={addressId ?? ''}
                    onChange={(event) => {
                      const address = addresses.find((item) => item.id === event.target.value);
                      setAddressId(address?.id);
                      const values = address
                        ? addressValues(address)
                        : { address: '', landmark: '', city: '', town: '' };
                      for (const [name, value] of Object.entries(values))
                        setValue(name as keyof CheckoutInput, value, { shouldValidate: Boolean(address) });
                    }}
                    className="h-12 rounded-control border border-control bg-surface px-4 type-body hover:border-fg focus-visible:border-accent-ink focus-visible:shadow-glow-sm focus-visible:outline-none"
                  >
                    {addresses.map((address) => (
                      <option key={address.id} value={address.id}>
                        {[address.label, address.line1, address.city].filter(Boolean).join(', ')}
                      </option>
                    ))}
                    <option value="">Use a new address</option>
                  </select>
                </Field>
              )}
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field {...labels('city', 'City')}>
                  <Controller
                    control={control}
                    name="city"
                    render={({ field }) => (
                      <Combobox
                        id="checkout-city"
                        label="City"
                        options={CITY_OPTIONS}
                        value={field.value}
                        invalid={Boolean(errors.city)}
                        onValueChange={(value) => {
                          setValue('city', value, { shouldValidate: true, shouldTouch: true });
                          rememberCity(value);
                        }}
                        placeholder="Choose your city"
                        searchPlaceholder="Type your city"
                        emptyText='Not in the list? Choose "Other city".'
                      />
                    )}
                  />
                </Field>
                {city === OTHER_CITY && (
                  <Field {...labels('town', 'Your city or town')}>
                    <Input autoComplete="address-level2" {...fieldProps('town')} />
                  </Field>
                )}
                <Field
                  {...labels('address', 'Full address', 'House or shop number, street, area')}
                  className="sm:col-span-2"
                >
                  <Textarea
                    autoComplete="street-address"
                    rows={2}
                    className="min-h-20"
                    {...fieldProps('address', true)}
                  />
                </Field>
                <Field
                  {...labels(
                    'landmark',
                    'Nearest landmark (optional)',
                    'A mosque, school or shop the rider will know',
                  )}
                  className="sm:col-span-2"
                >
                  <Input {...fieldProps('landmark', true)} />
                </Field>
              </div>
              {account && !addressId && (
                <Checkbox
                  label="Save this address to my account"
                  checked={saveAddress}
                  onCheckedChange={(value) => setSaveAddress(value === true)}
                />
              )}
            </>
          )}
          <Field
            {...labels(
              'notes',
              'Order notes (optional)',
              'For example your car model, or the best time to call',
            )}
          >
            <Textarea rows={2} className="min-h-20" {...fieldProps('notes', true)} />
          </Field>
        </Step>

        <Step number={3} title="Payment">
          <fieldset
            className="grid gap-3"
            data-invalid={errors.payment ? '' : undefined}
            tabIndex={-1}
            aria-describedby={errors.payment ? 'checkout-payment-note' : undefined}
          >
            <legend className="sr-only">How do you want to pay?</legend>
            {quote.payments.map((item) => (
              <div key={item.method} className="grid gap-3">
                <ChoiceCard
                  title={item.label}
                  text={item.problem ?? item.description}
                  aside={item.fee > 0 && !item.problem ? `+ ${formatPaisa(item.fee)}` : undefined}
                  Icon={ICONS[item.method]}
                  value={item.method}
                  disabled={Boolean(item.problem)}
                  {...register('payment')}
                />
                {payment === item.method && manual && (
                  <div className="grid animate-fade-in gap-5 rounded-card border border-line bg-raised p-4 sm:p-5">
                    <p className="type-body">
                      Send <strong className="tabular-nums">{formatPaisa(quote.total)}</strong> to this
                      account:
                    </p>
                    <PaymentAccounts accounts={accounts.filter((entry) => entry.method === item.method)} />
                    <ProofFields
                      file={file}
                      onFile={setFile}
                      reference={reference}
                      onReference={setReference}
                    />
                    <p className="text-muted type-small">
                      Not paid yet? Place your order now and upload the screenshot later from your order page.
                    </p>
                  </div>
                )}
              </div>
            ))}
            {errors.payment && (
              <p
                id="checkout-payment-note"
                role="alert"
                className="flex items-start gap-1.5 text-danger-ink type-small"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {errors.payment.message}
              </p>
            )}
          </fieldset>
        </Step>

        <div className="grid gap-4 rounded-card border border-line bg-raised p-5 sm:p-6">
          <Controller
            control={control}
            name="terms"
            render={({ field }) => (
              <Checkbox
                label="I agree to the terms and the return policy"
                checked={field.value}
                onCheckedChange={(value) =>
                  setValue('terms', value === true, { shouldValidate: true, shouldTouch: true })
                }
                aria-invalid={Boolean(errors.terms) || undefined}
                aria-describedby={errors.terms ? 'checkout-terms-note' : undefined}
              />
            )}
          />
          {errors.terms && (
            <p id="checkout-terms-note" role="alert" className="text-danger-ink type-small">
              {errors.terms.message}
            </p>
          )}
          <p className="text-muted type-small">
            Read the{' '}
            <Link
              href="/policies/terms"
              target="_blank"
              className="text-accent-ink underline underline-offset-4"
            >
              terms
            </Link>{' '}
            and the{' '}
            <Link
              href="/policies/returns"
              target="_blank"
              className="text-accent-ink underline underline-offset-4"
            >
              return policy
            </Link>
            .
          </p>
          {problem && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-control border border-danger-ink/50 p-3 text-danger-ink type-body"
            >
              <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden /> {problem}
            </p>
          )}
          <Button type="submit" size="lg" loading={isSubmitting} disabled={pending}>
            Place order · {formatPaisa(quote.total)}
          </Button>
        </div>
      </form>
    </div>
  );
}

const Step = ({ number, title, children }: { number: number; title: string; children: ReactNode }) => (
  <section
    aria-labelledby={`step-${number}`}
    className="grid gap-5 rounded-card border border-line bg-surface/40 p-4 sm:p-6"
  >
    <h2 id={`step-${number}`} className="flex items-center gap-3 type-h3">
      <span
        className="grid size-8 place-items-center rounded-pill bg-neon font-mono text-sm font-bold text-void"
        aria-hidden
      >
        {number}
      </span>
      {title}
    </h2>
    {children}
  </section>
);
