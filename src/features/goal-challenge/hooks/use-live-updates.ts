import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { subscribeToProgress } from '../api/realtime';
import { IS_PREVIEW } from '../config';

/**
 * Subscribes only while the screen is focused and the app is in the foreground.
 * `live` is true only when a realtime channel is actually attached, so screens
 * never claim live data while offline, in preview mode or without a session.
 */
export function useLiveUpdates(): { live: boolean } {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [live, setLive] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['gc'] });
  }, [queryClient]);

  useFocusEffect(
    useCallback(() => {
      if (IS_PREVIEW || !user?.id || !appActive) {
        setLive(false);
        return undefined;
      }
      setLive(true);
      const unsubscribe = subscribeToProgress(user.id, invalidate);
      return () => {
        setLive(false);
        unsubscribe();
      };
    }, [appActive, user?.id, invalidate])
  );

  return { live };
}

/** Stale-data refresh when the app comes back to the foreground. */
export function useForegroundRefresh() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (state) => {
      if (previous !== 'active' && state === 'active') {
        void queryClient.invalidateQueries({ queryKey: ['gc'] });
      }
      previous = state;
    });
    return () => subscription.remove();
  }, [queryClient]);
}
