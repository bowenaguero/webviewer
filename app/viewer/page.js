'use client';

import { HistoryTable } from '@/components/history';
import { Button } from '@/components/ui/button';
import { db } from '@/lib';
import { useLiveQuery } from 'dexie-react-hooks';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

export default function ViewerPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <ViewerContent />
    </Suspense>
  );
}

function ViewerContent() {
  const history = useLiveQuery(() => db.history.toArray());

  if (!history) {
    return <LoadingSpinner />;
  }

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-4 px-6 text-center">
        <h1 className="text-xl font-medium">No history loaded</h1>
        <p className="max-w-md text-sm text-gray-400">
          Upload a browser history file on the home page. Parsing stays in this
          browser.
        </p>
        <Button asChild>
          <Link href="/">Upload a file</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex justify-center px-3 md:px-0">
      <div className="w-full md:w-[90%]">
        <HistoryTable history={history} />
      </div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-[calc(100vh-120px)]">
      <div className="flex flex-col items-center gap-5">
        <Loader2 className="size-12 animate-spin" />
        <span className="text-xs sm:text-sm">Loading your history...</span>
      </div>
    </div>
  );
}
