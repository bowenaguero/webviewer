import './globals.css';
import Analytics from '@/components/analytics/Analytics';
import MotionRoot from '@/components/motion/MotionRoot';
import Topbar from '@/components/topbar/Topbar';
import { Toaster } from '@/components/ui/sonner';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { GeistSans } from 'geist/font/sans';
import { ThemeProvider } from 'next-themes';

const description =
  'Analyze browser history privately. Everything runs in your browser, so your data never leaves it.';

export const viewport: Viewport = {
  themeColor: '#18181b',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://backtrack.websec.tools'),
  title: 'Backtrack',
  description,
  openGraph: {
    type: 'website',
    siteName: 'Backtrack',
    title: 'Backtrack',
    description,
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Backtrack',
    description,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style>
          {`
            ::selection {
              background-color: #a0aec0;
              color: white;
            }

            ::-moz-selection {
              background-color: #a0aec0;
              color: white;
            }
          `}
        </style>
      </head>
      <body className={GeistSans.className}>
        <Analytics />
        <MotionRoot>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
          >
            <Toaster />
            <div className="flex min-h-dvh flex-col bg-gray-900">
              <Topbar />
              <div className="flex flex-1 flex-col">{children}</div>
            </div>
          </ThemeProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
