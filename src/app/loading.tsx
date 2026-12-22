import React from 'react';
import { SamsLoader } from '@/components/ui/sams-loader';

export default function Loading() {
  return <SamsLoader variant="fullpage" label="جاري تحميل البيانات..." subLabel="بوابة الشكاوى الأكاديمية" />;
}
