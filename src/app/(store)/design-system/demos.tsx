'use client';

import { useState } from 'react';
import { toast } from '@/lib/toast';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio, RadioGroup, Slider, Switch } from '@/components/ui/choice';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogClose, DialogContent, DialogTrigger, SheetContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToastArea } from '@/components/ui/ToastArea';
import { Tooltip } from '@/components/ui/tooltip';
import { formatPaisa, rupees } from '@/lib/money';

const SORTS = [
  { value: 'new', label: 'Newest first' },
  { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' },
  { value: 'rating', label: 'Best rated', disabled: true },
];
const CARS = ['Alto', 'City', 'Civic', 'Corolla', 'Cultus', 'Mehran', 'Sportage', 'Yaris'].map((name) => ({
  value: name.toLowerCase(),
  label: name,
}));

export function PickerDemo() {
  const [car, setCar] = useState('');
  return (
    <>
      <Field label="Sort by" htmlFor="ds-sort">
        <Select id="ds-sort" options={SORTS} defaultValue="new" />
      </Field>
      <Field label="Car model" htmlFor="ds-car">
        <Combobox id="ds-car" label="Car model" options={CARS} value={car} onValueChange={setCar} />
      </Field>
    </>
  );
}

export function ChoiceDemo() {
  const [range, setRange] = useState([2000, 18000]);
  const [quantity, setQuantity] = useState(1);
  const [low = 0, high = 0] = range;
  return (
    <div className="grid gap-8 md:grid-cols-3">
      <div>
        <Checkbox label="In stock only" defaultChecked />
        <Checkbox label="On sale" />
        <Checkbox label="Used parts" disabled />
      </div>
      <RadioGroup defaultValue="cod" aria-label="Payment" className="content-start">
        <Radio value="cod" label="Cash on Delivery" />
        <Radio value="jazzcash" label="JazzCash" />
        <Radio value="card" label="Card" disabled />
      </RadioGroup>
      <div>
        <Switch label="Only parts that fit my car" defaultChecked />
        <Switch label="Email me about offers" />
        <Switch label="Same-day delivery" disabled />
      </div>
      <div className="md:col-span-2">
        <p className="font-medium type-small">
          Price: {formatPaisa(rupees(low))} to {formatPaisa(rupees(high))}
        </p>
        <Slider
          value={range}
          onValueChange={setRange}
          min={0}
          max={30000}
          step={500}
          thumbLabels={['Lowest price', 'Highest price']}
        />
      </div>
      <QuantityStepper value={quantity} onChange={setQuantity} max={5} />
    </div>
  );
}

export function DisclosureDemo() {
  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <Tabs defaultValue="specs">
        <TabsList aria-label="Product details">
          <TabsTrigger value="specs">Specs</TabsTrigger>
          <TabsTrigger value="fit">Fits</TabsTrigger>
          <TabsTrigger value="reviews" disabled>
            Reviews
          </TabsTrigger>
        </TabsList>
        <TabsContent value="specs" className="text-muted type-body">
          Ceramic pads for the front axle.
        </TabsContent>
        <TabsContent value="fit" className="text-muted type-body">
          Honda Civic, 2016 to 2021.
        </TabsContent>
      </Tabs>
      <Accordion type="single" collapsible defaultValue="delivery">
        <AccordionItem value="delivery">
          <AccordionTrigger>Do you deliver to my city?</AccordionTrigger>
          <AccordionContent>Yes. We send orders all over Pakistan by courier.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="payment">
          <AccordionTrigger>How can I pay?</AccordionTrigger>
          <AccordionContent>Cash on Delivery, JazzCash, EasyPaisa or bank transfer.</AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

export function OverlayDemo() {
  return (
    <>
      <ToastArea />
      <div className="flex flex-wrap gap-3">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">Open dialog</Button>
          </DialogTrigger>
          <DialogContent title="Remove this item?" description="You can add it again from the product page.">
            <div className="flex flex-wrap gap-3">
              <DialogClose asChild>
                <Button variant="danger">Remove</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="ghost">Keep it</Button>
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
        {(['right', 'bottom'] as const).map((side) => (
          <Dialog key={side}>
            <DialogTrigger asChild>
              <Button variant="secondary">Open {side} sheet</Button>
            </DialogTrigger>
            <SheetContent side={side} title="Filters" description="Narrow the list down to what you need.">
              <Checkbox label="In stock only" defaultChecked />
              <DialogClose asChild>
                <Button>Show results</Button>
              </DialogClose>
            </SheetContent>
          </Dialog>
        ))}
        <Tooltip content="The number printed on the original part.">
          <Button variant="secondary">Hover for tooltip</Button>
        </Tooltip>
        <Button
          variant="secondary"
          onClick={() => toast.success('Added to cart', { description: 'Front ceramic brake pads' })}
        >
          Success message
        </Button>
        <Button variant="secondary" onClick={() => toast.error('Only 2 left in stock')}>
          Error message
        </Button>
      </div>
    </>
  );
}
