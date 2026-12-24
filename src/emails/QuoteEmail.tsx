import { Section, Text } from 'react-email';
import { site } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { Action, C, EmailLayout, Line, Panel, Paragraph } from './Layout';

export type QuoteReplyProps = {
  reference: string;
  contactName: string;
  serviceName: string;
  pricePaisa: number;
  message: string;
  whatsapp: string;
};

export const quoteReplySubject = ({ reference, serviceName }: { reference: string; serviceName: string }) =>
  `Your price for ${serviceName.toLowerCase()}: ${reference}`;

/** The shop's price for a quote request, with the staff member's message. */
export function QuoteReplyEmail({
  reference,
  contactName,
  serviceName,
  pricePaisa,
  message,
  whatsapp,
}: QuoteReplyProps) {
  return (
    <EmailLayout preview={`Our price: ${formatPaisa(pricePaisa)}`} title="Here is our price">
      <Paragraph>Hi {contactName},</Paragraph>
      {message
        .split(/\n+/)
        .filter(Boolean)
        .map((line, index) => (
          <Paragraph key={index}>{line}</Paragraph>
        ))}
      <Panel>
        <Text style={{ margin: 0, fontSize: 13, letterSpacing: 1, color: C.muted }}>
          {serviceName.toUpperCase()}
        </Text>
        <Text style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 700, color: C.neon }}>
          {formatPaisa(pricePaisa)}
        </Text>
        <Section style={{ marginTop: 16 }}>
          <Line label="Request" value={reference} />
        </Section>
      </Panel>
      <Section style={{ margin: '0 0 16px' }}>
        <Action href={whatsapp}>Reply on WhatsApp to go ahead</Action>
      </Section>
      <Paragraph muted>Or call us on {site.phone.display}.</Paragraph>
    </EmailLayout>
  );
}
