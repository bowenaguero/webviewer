'use client';

import FileUpload from '@/components/fileupload/FileUpload';

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight text-balance text-gray-50 md:text-4xl">
          Viewer
        </h1>
        <p className="mt-2 max-w-[42rem] text-sm leading-6 text-pretty text-gray-300">
          Read a browser history file in this browser. It is not uploaded.
        </p>
        <div className="mt-6">
          <FileUpload />
        </div>
      </main>
      <footer className="px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-xl gap-2 text-sm">
          <a
            href="https://github.com/bowenaguero/webviewer"
            target="_blank"
            rel="noreferrer"
            title="Open the GitHub repository"
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
          >
            GitHub
          </a>
          <a
            href="https://buymeacoffee.com/bowenaguero"
            target="_blank"
            rel="noreferrer"
            title="Buy Bowen a coffee"
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-gray-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
          >
            Coffee
          </a>
        </div>
      </footer>
    </div>
  );
}
