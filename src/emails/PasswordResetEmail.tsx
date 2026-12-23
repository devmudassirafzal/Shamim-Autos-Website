import { Action, EmailLayout, Paragraph } from './Layout';

export function PasswordResetEmail({ name, link }: { name: string; link: string }) {
  return (
    <EmailLayout preview="Choose a new password for your account" title="Choose a new password">
      <Paragraph>Hi {name},</Paragraph>
      <Paragraph>
        Someone asked to reset the password of your Shamim Autos account. If it was you, use this button
        within one hour.
      </Paragraph>
      <Action href={link}>Choose a new password</Action>
      <Paragraph muted>
        <br />
        If it was not you, ignore this email. Your password stays the same.
      </Paragraph>
    </EmailLayout>
  );
}
