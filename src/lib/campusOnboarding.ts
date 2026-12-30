export const CAMPUS_ONBOARDED_KEY = '@dantel_campus_onboarded';
export const CAMPUS_GOAL_KEY = '@dantel_campus_goal';

export const CAMPUS_GOAL_OPTIONS = [
  { id: 'goal-2k-week', label: '2,000 ETB per week', value: 2000, period: 'week' as const },
  { id: 'goal-5k-month', label: '5,000 ETB per month', value: 5000, period: 'month' as const },
  { id: 'goal-10k-month', label: '10,000 ETB per month', value: 10000, period: 'month' as const },
  { id: 'goal-custom', label: 'Enter my own goal', value: 0, period: 'custom' as const },
];

export const SIM = {
  productName: 'Shockproof Phone Cover',
  productEmoji: '📱',
  productPrice: 300,
  deliveryFee: 30,
  reward: 30,
  friendName: 'Mimi',
  friendPhone: '09•• ••• 214',
  location: 'Science Library Locker',
};

export const campusOnboardingCopy = {
  // Screen 1 — Welcome
  welcomeHeadline: 'Your friends need things. You can earn!',
  welcomeBody:
    'Find products your friends need on Dantel. Order for them, and earn a reward when their order is delivered.',
  welcomePrimary: 'Show Me How',
  welcomeSecondary: 'Skip to Campus Deals',

  // Screen 2 — Real-life challenge
  challengeHeadline: "Let's try an example!",
  challengeFriendMsg: 'I need a phone cover. Do you know where I can get one?',
  challengeQuestion: 'Could you help your friend find this product?',
  challengeYes: "Yes, let's try!",
  challengeHow: 'Show me how.',

  // Screen 3 — How it works
  howHeadline: 'Here is how Dantel works',
  howStep1Title: 'Find it',
  howStep1Desc: 'Search for the phone cover on Dantel.',
  howStep2Title: 'Order for your friend',
  howStep2Desc: "Tap Treat My Friend and enter the buyer's details with their permission.",
  howStep3Title: 'Get rewarded',
  howStep3Desc: 'When the order is successfully delivered, receive the advertised reward.',
  howCta: 'See an Example Order',

  // Screen 4 — Example order
  demoHeadline: 'This is how an order looks',
  demoBadge: 'Example · no real order is placed',
  demoProductLabel: 'Product',
  demoDeliveryLabel: 'Delivery',
  demoTotalLabel: 'Your friend pays',
  demoPaysNote: 'Your friend pays for the product and delivery.',
  demoRewardLabel: 'Your reward after successful delivery',
  demoCta: 'See What Happens Next',

  // Screen 5 — Delivery
  deliveryStage1: 'Product selected',
  deliveryStage2: 'Order confirmed',
  deliveryStage3: 'Product prepared',
  deliveryStage4: 'On the way',
  deliveryStage5: 'Friend received it',
  deliveryWon: 'Your friend got the product!',
  deliveryEarned: 'You earned 30 ETB!',
  deliveryNote: 'Your reward is credited after successful delivery and verification.',
  deliveryIllustrative: 'Illustrative example only — no real order exists.',
  deliveryCta: 'What Can I Do With My Reward?',

  // Screen 6 — Reward tangible
  rewardHeadline: 'Your reward can get you something you enjoy.',
  rewardBody:
    'Use eligible rewards for available coffee or food offers, or request a cash payout when supported.',
  rewardCoffee: 'Coffee',
  rewardCoffeeDesc: 'A warm cup on campus.',
  rewardFood: 'Food',
  rewardFoodDesc: 'Meals at partner spots.',
  rewardCash: 'Cash payout',
  rewardCashDesc: 'When supported in your area.',
  rewardConditions:
    'Minimum balance, eligibility, and expiry rules may apply. You will see them before you order.',
  rewardCta: 'I Understand',

  // Screen 7 — Goal
  goalHeadline: 'What would you like to aim for?',
  goalBody:
    'Choose a goal to track your progress. Your actual earnings depend on completed eligible orders; income is not guaranteed.',
  goalCta: 'Set My Goal',

  // Screen 8 — Ready
  readyHeadline: "You're ready to start!",
  readyBody:
    "Browse discounted everyday products, choose Treat My Friend, and see the reward before placing an order.",
  readyPoint1: 'Your friend gets the product.',
  readyPoint2: 'Dantel arranges delivery.',
  readyPoint3: 'You receive your eligible reward after successful delivery.',
  readyCta: 'Explore Campus Deals',
};
