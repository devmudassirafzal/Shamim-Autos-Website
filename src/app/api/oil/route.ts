import { NextResponse } from 'next/server';
import { resolveVehicle } from '@/lib/vehicle';
import { oilAdvice } from '@/server/oil';
import { allowRequest } from '@/server/rate-limit';

/** The Oil Finder: grade, amount, oil and filter for one car. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const vehicle = resolveVehicle({
    make: params.get('make'),
    model: params.get('model'),
    year: params.get('year'),
    variant: params.get('variant'),
  });
  if (!vehicle)
    return NextResponse.json({ advice: null, message: 'Choose your car first.' }, { status: 400 });
  if (!(await allowRequest('oil-finder')))
    return NextResponse.json(
      { advice: null, message: 'Too many requests. Please wait a minute.' },
      { status: 429 },
    );
  return NextResponse.json(
    { advice: await oilAdvice(vehicle) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
