import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo/standard.css';
import '@fontsource/syncopate/latin-700.css';
import './globals.css';

const title = 'Infall | Fall into a black hole';
const description = 'Scroll into a black hole and see what bends, what glows and how long you would last inside three real ones.';
const image = { url: '/share.jpg', width: 1200, height: 630, alt: 'A black hole with a tilted, glowing disk, and the words Fall into a black hole' };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://127.0.0.1:4330'),
  title,
  description,
  openGraph: { title, description, type: 'website', url: '/', images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#050308' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Without JavaScript the picture never changes, so dim it and drop the distance readout. */}
        <noscript><style>{'.stage::after{content:"";position:absolute;inset:0;background:rgb(5 3 8 / .7)}.gauge{display:none}'}</style></noscript>
        {children}
      </body>
    </html>
  );
}
