export const GOAL_CHALLENGE_API_VERSION = 1;

const flag = process.env.EXPO_PUBLIC_GOAL_CHALLENGE;
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false;

/**
 * 'preview' renders local fixtures and is only reachable in a dev build.
 * 'live' talks to the Supabase RPCs. 'off' hides the tab entirely.
 * Release builds default to 'live' unless EXPO_PUBLIC_GOAL_CHALLENGE=off.
 */
export type GoalChallengeMode = 'off' | 'preview' | 'live';

export const GOAL_CHALLENGE_MODE: GoalChallengeMode =
  flag === 'off' ? 'off' : flag === 'on' ? 'live' : isDev ? 'preview' : 'live';

export const IS_PREVIEW = GOAL_CHALLENGE_MODE === 'preview';
export const IS_ENABLED = GOAL_CHALLENGE_MODE !== 'off';
