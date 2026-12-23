/** "+92 333-602 1857", "0092..." and "333 6021857" all become "03336021857". Null when it is not a Pakistani mobile. */
export function normalizeMobile(input: string): string | null {
  const digits = input
    .replace(/\D/g, '')
    .replace(/^(0092|92)(?=3)/, '0')
    .replace(/^3(?=\d{9}$)/, '03');
  return /^03\d{9}$/.test(digits) ? digits : null;
}

/** 03336021857 → 0333-6021857 */
export const formatMobile = (mobile: string) => mobile.replace(/^(\d{4})(\d{7})$/, '$1-$2');

/** For wa.me links: 03336021857 → 923336021857 */
export const internationalMobile = (mobile: string) => mobile.replace(/^0/, '92');
