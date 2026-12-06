import './globals.css';
import Analytics from '@/components/analytics/Analytics';
import Topbar from '@/components/topbar/Topbar';
import { Toaster } from '@/components/ui/sonner';
import { GeistSans } from 'geist/font/sans';
import { ThemeProvider } from 'next-themes';

export const metadata = {
  title: 'Viewer',
  description: 'Analyze browser history',
};

export const viewport = {
  themeColor: '#18181b',
};

export default function RootLayout({ children }) {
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
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:bg-gray-100 focus:px-3 focus:py-2 focus:text-sm focus:text-gray-950 focus:ring-2 focus:ring-white focus:outline-none"
        >
          Skip to content
        </a>
        <Analytics />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
        >
          <Toaster />
          <div className="flex min-h-dvh flex-col bg-gray-900">
            <Topbar />
            <div id="content" className="flex flex-1 flex-col">{children}</div>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
