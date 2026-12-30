import { Segmented } from '@/components/ui/ds';
import { setLens, type Lens } from '@/lib/lens';
import { router, usePathname } from 'expo-router';

const OPTIONS = [
  { key: 'earn', label: 'Reseller' },
  { key: 'shop', label: 'Shopper' },
  { key: 'sell', label: 'Seller' },
];

/**
 * Earn | Shop | Sell lens switch. Shop = home, Earn = Reseller Market, Sell = Sell flow.
 * Purely navigation — no data logic. The active lens is set ONLY on an explicit tap
 * (each role screen also sets it on mount), so it persists across the other tabs and
 * does not silently revert to Shop when the home screen is focused.
 */
export function RoleSegmented() {
  const path = usePathname() || '';
  const value: Lens = path.includes('reseller-market') ? 'earn' : path.includes('seller') ? 'sell' : 'shop';
  const go = (key: string) => {
    if (key === value) return;
    setLens(key as Lens);
    if (key === 'earn') router.push('/reseller-market' as never);
    else if (key === 'sell') router.push('/seller-shop' as never);
    else router.push('/');
  };
  return <Segmented options={OPTIONS} value={value} onChange={go} />;
}
