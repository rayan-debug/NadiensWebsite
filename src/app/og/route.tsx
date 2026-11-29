import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getSettings } from '@/lib/content';

/** Branded 1200×630 social preview: /og?title=…&kicker=… */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const s = await getSettings();
  const title = (url.searchParams.get('title') || `${s.honorific} ${s.fullName}`).slice(0, 140);
  const kicker = (url.searchParams.get('kicker') || s.title).slice(0, 80);
  const fonts = path.join(process.cwd(), 'src/assets/fonts');
  const [serif, serifItalic, sans] = await Promise.all([
    readFile(path.join(fonts, 'CormorantGaramond-500.ttf')),
    readFile(path.join(fonts, 'CormorantGaramond-400i.ttf')),
    readFile(path.join(fonts, 'Montserrat-500.ttf')),
  ]);
  const size = title.length > 70 ? 64 : title.length > 40 ? 78 : 96;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#f7f3ed', padding: '70px 80px', fontFamily: 'Montserrat', color: '#241f1c', position: 'relative' }}>
        <div style={{ position: 'absolute', right: -160, top: -160, width: 560, height: 560, borderRadius: 9999, background: '#efe3df' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 2, height: 34, background: '#a98b58' }} />
          <div style={{ fontSize: 22, letterSpacing: 5, textTransform: 'uppercase', color: '#74675b' }}>{kicker}</div>
        </div>
        <div style={{ fontFamily: 'Cormorant', fontSize: size, lineHeight: 1.04, letterSpacing: -1, maxWidth: 1000, display: 'flex' }}>{title}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid #cbbfae', paddingTop: 26 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontFamily: 'Cormorant Italic', fontSize: 40, color: '#8a5862', display: 'flex' }}>{`${s.honorific} ${s.fullName}`}</div>
            <div style={{ fontSize: 18, color: '#74675b', marginTop: 4 }}>{s.specialty}</div>
          </div>
          <div style={{ width: 70, height: 70, borderRadius: 9999, border: '1.5px solid #a98b58', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Cormorant Italic', fontSize: 32, color: '#6c3f49' }}>
            {s.fullName.split(' ').map((w) => w[0]).join('').slice(0, 2)}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200, height: 630,
      fonts: [
        { name: 'Cormorant', data: serif, weight: 500, style: 'normal' },
        { name: 'Cormorant Italic', data: serifItalic, weight: 400, style: 'italic' },
        { name: 'Montserrat', data: sans, weight: 500, style: 'normal' },
      ],
      headers: { 'Cache-Control': 'public, max-age=86400' },
    },
  );
}
