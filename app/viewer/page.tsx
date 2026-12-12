'use client';

import { HistoryTable } from '@/components/history';
import { Loader2 } from 'lucide-react';
import { Suspense } from 'react';

export default function ViewerPage() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<LoadingSpinner />}>
        <HistoryTable />
      </Suspense>
    </main>
  );
}

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-[calc(100vh-120px)]">
      <div className="flex flex-col items-center gap-5">
        <Loader2 className="size-12 animate-spin motion-reduce:animate-none" />
        <span className="text-xs sm:text-sm">Loading your history...</span>
      </div>
    </div>
  );
}
