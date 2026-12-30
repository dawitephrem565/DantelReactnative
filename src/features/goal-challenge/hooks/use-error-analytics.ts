import { useEffect } from 'react';
import { track } from '@/lib/analytics';

export function useErrorAnalytics(screen: string, isError: boolean, code: string) {
  useEffect(() => {
    if (isError) track('error_shown', { screen, code });
  }, [isError, screen, code]);
}
