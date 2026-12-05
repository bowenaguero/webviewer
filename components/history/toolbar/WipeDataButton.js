'use client';

import { Button } from '@/components/ui/button';
import db from '@/lib/db';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function WipeDataButton({ className = '' }) {
  const router = useRouter();

  const onClick = async () => {
    const confirmed = window.confirm(
      'Wipe the parsed history stored in this browser? The original file is not changed.',
    );
    if (!confirmed) return;

    await db.history.clear();
    toast.success('History wiped from this browser');
    router.push('/');
  };

  return (
    <Button
      variant="ghost"
      className={`text-gray-500 hover:bg-gray-800 text-sm ${className}`}
      onClick={onClick}
    >
      Wipe data
    </Button>
  );
}
