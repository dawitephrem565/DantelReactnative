import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Segmented } from '@/components/ui/ds';
import { useDantel } from '@/theme/useDantel';
import { getLens, subscribeLens, type Lens } from '@/lib/lens';
import OrderHistoryScreen from '@/components/screens/OrderHistoryScreen';
import TransactionsScreen from '@/components/screens/TransactionsScreen';
import EarnWalletView from '@/components/screens/find-this-for-me/EarnWalletView';

/**
 * "My money" tab. In the Shop role it is just Orders (no Orders|Wallet segmented);
 * in other roles it keeps the Orders | Wallet segmented. The top toolbar
 * (menu · title · bell) comes from the tab header (same as Find it). Embedded
 * screens hide their own headers so there is a single clean toolbar.
 */
export default function MyMoney() {
  const { c } = useDantel();
  const [tab, setTab] = useState<'orders' | 'wallet'>('orders');
  const [lens, setLens] = useState<Lens>(getLens());
  useEffect(() => subscribeLens(setLens), []);
  const isShop = lens === 'shop';
  const isEarn = lens === 'earn';

  if (isShop) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <OrderHistoryScreen hideHeader />
      </View>
    );
  }

  if (isEarn) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <EarnWalletView />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={styles.segmentWrap}>
        <Segmented
          options={[
            { key: 'orders', label: 'Orders' },
            { key: 'wallet', label: 'Wallet' },
          ]}
          value={tab}
          onChange={(k) => setTab(k as 'orders' | 'wallet')}
        />
      </View>
      {tab === 'orders' ? <OrderHistoryScreen hideHeader /> : <TransactionsScreen hideHeader />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  segmentWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
});
