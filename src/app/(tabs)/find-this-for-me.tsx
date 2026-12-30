import CreateRequestModal from '@/components/screens/find-this-for-me/CreateRequestModal';
import EarnRequestsView from '@/components/screens/find-this-for-me/EarnRequestsView';
import PublicRequestsFeed from '@/components/screens/find-this-for-me/PublicRequestsFeed';
import ShopRequestsView from '@/components/screens/find-this-for-me/ShopRequestsView';
import { loadLens, type Lens } from '@/lib/lens';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export default function FindThisForMeTab() {
  const [lens, setLens] = useState<Lens>('shop');
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      loadLens().then(setLens);
    }, [])
  );

  // Earn (reseller): Requests = Feed | My Offer (give offers).
  if (lens === 'earn') return <EarnRequestsView />;
  // Sell: existing public feed.
  if (lens === 'sell') return <PublicRequestsFeed />;

  // Shop role: single "My requests" page, no tabs. New request opens the post sheet.
  return (
    <>
      <ShopRequestsView key={refreshKey} onNewRequest={() => setCreateOpen(true)} />
      {createOpen && (
        <CreateRequestModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </>
  );
}
