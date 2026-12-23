'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Quote, QuoteRequest } from '@/lib/quote';

export async function fetchQuote(body: string, signal?: AbortSignal): Promise<Quote> {
  const response = await fetch('/api/quote', {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Quote failed: ${response.status}`);
  return response.json();
}

/** Prices a cart whenever it changes. Keeps the last answer on screen while a new one loads. */
export function useQuote(request: QuoteRequest | null) {
  const body = request && JSON.stringify(request);
  const [answer, setAnswer] = useState<{ body: string; quote: Quote } | null>(null);
  const [failedBody, setFailedBody] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    // Waits for quick taps on "One more" to finish.
    const timer = setTimeout(async () => {
      try {
        const quote = await fetchQuote(body, controller.signal);
        setAnswer({ body, quote });
        setFailedBody(null);
      } catch {
        if (!controller.signal.aborted) setFailedBody(body);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, attempt]);

  return {
    quote: body ? (answer?.quote ?? null) : null,
    /** True while the numbers on screen are not yet for the current cart. */
    pending: Boolean(body) && answer?.body !== body && failedBody !== body,
    failed: Boolean(body) && failedBody === body,
    retry: useCallback(() => {
      setFailedBody(null);
      setAttempt((value) => value + 1);
    }, []),
    /** Puts a quote from another answer (for example a refused order) on screen. */
    replace: useCallback((quote: Quote) => body && setAnswer({ body, quote }), [body]),
  };
}
