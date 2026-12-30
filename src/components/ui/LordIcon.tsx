import LottieView from 'lottie-react-native';

const ICONS = {
  student: require('@/assets/images/lordicon/student.json'),
  consultation: require('@/assets/images/lordicon/consultation.json'),
  search: require('@/assets/images/lordicon/search.json'),
  basket: require('@/assets/images/lordicon/basket.json'),
  star: require('@/assets/images/lordicon/star.json'),
  delivery: require('@/assets/images/lordicon/delivery.json'),
  heart: require('@/assets/images/lordicon/heart.json'),
  growth: require('@/assets/images/lordicon/growth.json'),
  confetti: require('@/assets/images/lordicon/confetti.json'),
  gift: require('@/assets/images/lordicon/gift.json'),
  home: require('@/assets/images/lordicon/home.json'),
  celebration: require('@/assets/images/lordicon/celebration.json'),
  money: require('@/assets/images/lordicon/money.json'),
  deal: require('@/assets/images/lordicon/deal.json'),
} as const;

export type LordIconName = keyof typeof ICONS;

export default function LordIcon({ name, size = 120 }: { name: LordIconName; size?: number }) {
  return <LottieView source={ICONS[name]} autoPlay loop style={{ width: size, height: size }} />;
}
