import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReactElement } from 'react';
import { render } from 'react-email';
import { Resend } from 'resend';

type Email = { to: string; subject: string; body: ReactElement };

/**
 * Sends one email and reports whether it went out. It never throws: a mail problem must not break an order.
 * With LOCAL_FILES_DIR and no Resend key, emails are saved as files so they can be read while testing.
 */
export async function sendEmail({ to, subject, body }: Email): Promise<boolean> {
  try {
    const [html, text] = await Promise.all([render(body), render(body, { plainText: true })]);
    const { RESEND_API_KEY, EMAIL_FROM, LOCAL_FILES_DIR } = process.env;

    if (RESEND_API_KEY && EMAIL_FROM) {
      const { error } = await new Resend(RESEND_API_KEY).emails.send({
        from: EMAIL_FROM,
        to,
        subject,
        html,
        text,
      });
      if (error) throw new Error(error.message);
      return true;
    }
    if (LOCAL_FILES_DIR) {
      const name = `${Date.now()}-${subject.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const folder = path.join(/* turbopackIgnore: true */ LOCAL_FILES_DIR, 'emails');
      await mkdir(folder, { recursive: true });
      await Promise.all([
        writeFile(path.join(folder, `${name}.html`), html),
        writeFile(path.join(folder, `${name}.txt`), `To: ${to}\nSubject: ${subject}\n\n${text}`),
      ]);
      return true;
    }
    console.warn(`Email "${subject}" was not sent: Resend is not set up.`);
    return false;
  } catch (error) {
    console.error(`Email "${subject}" failed`, error);
    return false;
  }
}
