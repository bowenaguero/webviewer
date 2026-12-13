import Link from 'next/link';
import { Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata = {
  title: 'Page not found · Backtrack',
};

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-medium text-gray-50">Page not found</h1>
      <p className="max-w-md text-sm text-gray-400">
        That address doesn&apos;t lead anywhere in Backtrack. Your history stays in this browser.
      </p>
      <Button asChild className="h-11">
        <Link href="/">
          <Home className="size-4" aria-hidden="true" />
          Back to home
        </Link>
      </Button>
    </main>
  );
}
