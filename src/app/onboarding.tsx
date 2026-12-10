import { router } from 'expo-router';
import React from 'react';

import { setSetting } from '../db/repo';
import { Onboarding } from '../features/Onboarding';

/** Xem lại giới thiệu từ Cài đặt. */
export default function OnboardingAgain() {
  return (
    <Onboarding
      onDone={() => {
        setSetting('onboarded', '1');
        router.back();
      }}
    />
  );
}
