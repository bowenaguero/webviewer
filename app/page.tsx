'use client';

import FileUpload from '@/components/fileupload/FileUpload';
import { GeistMono } from 'geist/font/mono';
import Image from 'next/image';
import dynamic from 'next/dynamic';

const NetworkBackground = dynamic(() => import('@/components/background/NetworkBackground'), {
  ssr: false,
});

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <NetworkBackground />
      <main className="relative flex flex-1 flex-col items-center justify-center px-4 pb-8 pt-[4.4rem] text-center">
        <h1
          className={`mb-6 flex items-center justify-center gap-3 text-balance text-5xl font-bold tracking-tight md:gap-4 md:text-6xl ${GeistMono.className}`}
        >
          <Image
            src="/backtrack-logo.svg"
            alt=""
            width={60}
            height={60}
            priority
            className="size-[0.9em] shrink-0"
          />
          Backtrack
        </h1>
        <FileUpload />
      </main>
      <footer className="relative px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
        <div className="flex justify-center gap-1 text-sm">
          <a
            href="https://github.com/bowenaguero/backtrack"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-sm px-3 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
          >
            GitHub
          </a>
          <a
            href="https://buymeacoffee.com/bowenaguero"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-sm px-3 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
          >
            Coffee
          </a>
        </div>
      </footer>
    </div>
  );
}
