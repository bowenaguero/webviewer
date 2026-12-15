import { Suspense } from 'react';
import { ComparePage } from '@/components/compare';

export const metadata = { title: 'Compare sessions · Backtrack' };

export default function Page() {
  return (
    <Suspense>
      <ComparePage />
    </Suspense>
  );
}
