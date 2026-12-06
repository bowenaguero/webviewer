'use client';

import FileUpload from '@/components/fileupload/FileUpload';
import { ShieldCheck } from 'lucide-react';
import { GeistMono } from 'geist/font/mono';

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-4 pb-8 md:pt-12">
        <h1
          className={`${GeistMono.className} text-4xl leading-none font-medium tracking-tight text-gray-50 md:text-5xl`}
        >
          {'// Viewer'}
        </h1>
        <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-pretty text-gray-200">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gray-100" aria-hidden="true" />
          <span>Parsed locally in your browser. Nothing is uploaded.</span>
        </p>
        <div className="mt-6">
          <FileUpload />
        </div>
      </main>
      <footer className="px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-3xl justify-end gap-2 text-sm md:justify-start">
          <a
            href="https://github.com/bowenaguero/webviewer"
            target="_blank"
            rel="noreferrer"
            title="Open the GitHub repository"
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
          >
            GitHub
          </a>
          <a
            href="https://buymeacoffee.com/bowenaguero"
            target="_blank"
            rel="noreferrer"
            title="Buy Bowen a coffee"
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
          >
            Coffee
          </a>
        </div>
      </footer>
    </div>
  );
}
