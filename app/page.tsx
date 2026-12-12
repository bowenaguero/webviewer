'use client';

import FileUpload from '@/components/fileupload/FileUpload';
import { GeistMono } from 'geist/font/mono';
import dynamic from 'next/dynamic';

const NetworkBackground = dynamic(() => import('@/components/background/NetworkBackground'), {
  ssr: false,
});

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <NetworkBackground />
      <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
        <h1
          className={`mb-6 text-balance text-5xl font-bold tracking-tight md:text-6xl ${GeistMono.className}`}
        >
          <span className="text-brand-hi">{'//'}</span>
          {' Viewer'}
        </h1>
        <FileUpload />
      </main>
      <footer className="relative px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
        <div className="flex justify-center gap-1 text-sm">
          <a
            href="https://github.com/bowenaguero/webviewer"
            target="_blank"
            rel="noreferrer"
            title="Open the GitHub repository"
            className="inline-flex min-h-11 items-center rounded-sm px-3 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-hi"
          >
            GitHub
          </a>
          <a
            href="https://buymeacoffee.com/bowenaguero"
            target="_blank"
            rel="noreferrer"
            title="Buy Bowen a coffee"
            className="inline-flex min-h-11 items-center rounded-sm px-3 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-hi"
          >
            Coffee
          </a>
        </div>
      </footer>
    </div>
  );
}
