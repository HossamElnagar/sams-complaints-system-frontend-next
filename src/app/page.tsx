import React, { Suspense } from 'react';
import { HomeContent } from '@/features/home/components/home-content';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24 bg-slate-50 dark:bg-[#06111f]">
          <div className="w-8 h-8 rounded-full border-2 border-[#c59b27] border-t-transparent animate-spin" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
