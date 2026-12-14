import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Atmos Pro | Enterprise Weather & Trip Intelligence',
  description:
    'Hyper-local live weather telemetry, Doppler precipitation radar, multi-destination route planner, 30-year climate time machine, and AI weather advisor.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#080F1D',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#080F1D] text-[#F5F8FF] antialiased`}>
        {children}
      </body>
    </html>
  );
}
