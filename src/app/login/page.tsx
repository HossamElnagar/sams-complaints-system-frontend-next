import React from 'react';
import { StaffLoginSection } from '@/features/auth/components/staff-login-section';

export const metadata = {
  title: 'تسجيل دخول الكادر الإداري | أكاديمية السادات للعلوم الإدارية',
  description: 'تسجيل دخول أعضاء الكادر الإداري ومسؤولي الفروع وأعضاء اللجان بأكاديمية السادات للعلوم الإدارية.',
};

export default function LoginPage() {
  return <StaffLoginSection />;
}
