'use client';

import FileUpload from '@/components/fileupload/FileUpload';
import { GeistMono } from 'geist/font/mono';

export default function Home() {
  return (
    <div className="flex min-h-[calc(100vh-120px)] flex-col items-center justify-center px-4 pb-12 text-center">
      <h1
        className={`mb-6 text-balance text-5xl font-bold tracking-tight md:text-6xl ${GeistMono.className}`}
      >
        {'// Viewer'}
      </h1>
      <FileUpload />
    </div>
  );
}
