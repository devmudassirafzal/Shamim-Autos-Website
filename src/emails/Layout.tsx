import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email';
import type { ReactNode } from 'react';
import { site, whatsappLink } from '@/config/site';

// Inline styles only: email apps ignore most stylesheets. Colours are the brand tokens from CLAUDE.md.
const FONT = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const C = {
  void: '#050607',
  carbon: '#0E1012',
  graphite: '#1A1D21',
  neon: '#90F20D',
  text: '#F2F4F5',
  muted: '#9BA3AB',
  line: '#2B3036',
};

export const Paragraph = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <Text style={{ margin: '0 0 16px', fontSize: 16, lineHeight: '24px', color: muted ? C.muted : C.text }}>
    {children}
  </Text>
);

export const Action = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button
    href={href}
    style={{
      backgroundColor: C.neon,
      color: C.void,
      borderRadius: 999,
      padding: '14px 28px',
      fontSize: 16,
      fontWeight: 700,
    }}
  >
    {children}
  </Button>
);

export const Panel = ({ children }: { children: ReactNode }) => (
  <Section
    style={{ backgroundColor: C.graphite, borderRadius: 12, padding: '16px 20px', margin: '8px 0 24px' }}
  >
    {children}
  </Section>
);

/** A label on the left and a value on the right, such as a price or a date. */
export const Line = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => {
  const style = {
    margin: '6px 0',
    fontSize: strong ? 18 : 15,
    fontWeight: strong ? 700 : 400,
    color: strong ? '#FFFFFF' : C.text,
  };
  return (
    <Row>
      <Column>
        <Text style={style}>{label}</Text>
      </Column>
      <Column align="right" style={{ whiteSpace: 'nowrap', paddingLeft: 16, verticalAlign: 'top' }}>
        <Text style={style}>{value}</Text>
      </Column>
    </Row>
  );
};

export function EmailLayout({
  preview,
  title,
  children,
}: {
  preview: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="dark" />
        <meta name="supported-color-schemes" content="dark" />
      </Head>
      <Preview>{preview}</Preview>
      <Body
        style={{ margin: 0, padding: '24px 8px', backgroundColor: C.void, color: C.text, fontFamily: FONT }}
      >
        <Container
          style={{
            maxWidth: 600,
            backgroundColor: C.carbon,
            borderRadius: 12,
            border: `1px solid ${C.line}`,
            overflow: 'hidden',
          }}
        >
          <Section style={{ backgroundColor: '#000000', padding: '24px 32px' }}>
            <Img
              src={`${site.url}/brand/logo-email.png`}
              width="220"
              alt={site.name}
              style={{ display: 'block' }}
            />
          </Section>
          <Section style={{ height: 4, lineHeight: '4px', backgroundColor: C.neon }} />
          <Section style={{ padding: '32px 32px 16px' }}>
            <Text
              style={{
                margin: '0 0 16px',
                fontSize: 26,
                lineHeight: '32px',
                fontWeight: 800,
                color: '#FFFFFF',
              }}
            >
              {title}
            </Text>
            {children}
          </Section>
          <Section style={{ padding: '0 32px 32px' }}>
            <Hr style={{ borderColor: C.line, margin: '16px 0 24px' }} />
            <Row>
              <Column>
                <Text style={{ margin: 0, fontSize: 14, lineHeight: '22px', color: C.muted }}>
                  Questions? Call {site.phone.display} or{' '}
                  <Link href={whatsappLink()} style={{ color: C.neon }}>
                    message us on WhatsApp
                  </Link>
                  .
                  <br />
                  {site.name}
                </Text>
              </Column>
            </Row>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
