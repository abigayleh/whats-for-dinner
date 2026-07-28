import { ImageResponse } from 'next/og';
import { siteDescription, siteName } from './lib/siteConfig';

export const alt = `${siteName} — ${siteDescription}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Colors are the literal values of --bg-soft / --brand-strong / --muted in globals.css;
// ImageResponse renders outside the document, so CSS vars aren't available here.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          background: '#f8e8d0',
          padding: '80px',
        }}
      >
        <div style={{ fontSize: 88, fontWeight: 700, color: '#123f32' }}>{siteName}</div>
        <div style={{ fontSize: 40, color: '#6f6d5f', marginTop: 24 }}>{siteDescription}</div>
      </div>
    ),
    size
  );
}
