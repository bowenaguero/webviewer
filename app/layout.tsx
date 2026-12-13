import './globals.css';
import Analytics from '@/components/analytics/Analytics';
import MotionRoot from '@/components/motion/MotionRoot';
import Topbar from '@/components/topbar/Topbar';
import { Toaster } from '@/components/ui/sonner';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GeistSans } from 'geist/font/sans';
import { ThemeProvider } from 'next-themes';

export const metadata: Metadata = {
  title: 'Backtrack',
  description: 'Analyze browser history',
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
