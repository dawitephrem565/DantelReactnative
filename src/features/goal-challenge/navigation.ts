import type { Href } from 'expo-router';
import type { OrderState } from './types';

export interface GoalOrderParams {
  id: string;
}

export interface GoalResultParams {
  cycleId: string;
}

export interface GoalOrdersParams {
  state: OrderState;
}

const href = (path: Href): Href => path;

export const goalHref = {
  home: href('/goal-challenge'),
  tiers: href('/goal-challenge/tiers'),
  confirm: href('/goal-challenge/confirm'),
  progress: href('/goal-challenge/progress'),
  rules: href('/goal-challenge/rules'),
  qr: href('/goal-challenge/qr'),
  priceRequests: href('/price-requests' as never),
  leaderboard: href('/goal-challenge/leaderboard'),
  orderForBuyer: href('/goal-challenge/order-for-buyer'),
  orderForBuyerWith: (productId: string) =>
    `/goal-challenge/order-for-buyer?productId=${encodeURIComponent(productId)}` as Href,
  orderState: (state: OrderState) => `/goal-challenge/orders?state=${state}` as Href,
  // Dynamic segments are excluded from typed-route literals, so these stay asserted.
  order: (id: string) => `/goal-challenge/order/${encodeURIComponent(id)}` as Href,
  result: (cycleId: string) => `/goal-challenge/result/${encodeURIComponent(cycleId)}` as Href,
};

export const deepLink = {
  progress: 'dantel://goal-challenge/progress',
  order: (id: string) => `dantel://goal-challenge/order/${id}`,
  result: (cycleId: string) => `dantel://goal-challenge/result/${cycleId}`,
};
