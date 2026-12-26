import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Bell, X } from 'lucide-react';
import { getPreviewChannels } from './data/starterChannels';
import { auth, testConnection } from './lib/firebase';
import {
  subscribeAdminAlerts,
  subscribeAdminOrders,
  subscribeChannels,
} from './lib/firestore';
import { formatInr } from './lib/validation';
import { AdminAlert, BuyerOrder, ChannelListing, OWNER_EMAIL } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import {
  MarketplaceFilterTab,
  MarketplaceView,
} from './components/MarketplaceView';
import { CheckoutModal } from './components/CheckoutModal';
import { ChannelStatsModal } from './components/ChannelStatsModal';
import { AdminPanel } from './components/AdminPanel';

function AppShell() {
  const [activeView, setActiveView] = useState<'marketplace' | 'admin'>('marketplace');
  const [catalogFilter, setCatalogFilter] = useState<MarketplaceFilterTab>('all');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [firestoreChannels, setFirestoreChannels] = useState<ChannelListing[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(true);

  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [alerts, setAlerts] = useState<AdminAlert[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<ChannelListing | null>(null);
  const [statsChannel, setStatsChannel] = useState<ChannelListing | null>(null);
  const [liveToast, setLiveToast] = useState<AdminAlert | null>(null);

  const knownAlertIdsRef = useRef<Set<string> | null>(null);

  const isAuthorizedAdmin = useMemo(() => {
    if (!user) return false;
    return (
      Boolean(user.emailVerified) &&
      user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
    );
  }, [user]);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    setChannelsLoading(true);
    const unsub = subscribeChannels(
      (list) => {
        setFirestoreChannels(list);
        setChannelsLoading(false);
      },
      (err) => {
        console.error('Channel subscription error:', err);
        setChannelsLoading(false);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin) {
      setOrders([]);
      setAlerts([]);
      knownAlertIdsRef.current = null;
      return;
    }

    const unsubOrders = subscribeAdminOrders(
      (list) => setOrders(list),
      (err) => console.error('Admin orders listener error:', err)
    );

    const unsubAlerts = subscribeAdminAlerts(
      (list) => {
        setAlerts(list);
        if (knownAlertIdsRef.current === null) {
          knownAlertIdsRef.current = new Set(list.map((a) => a.id));
        } else {
          const newestUnread = list.find(
            (a) => !a.isRead && !knownAlertIdsRef.current!.has(a.id)
          );
          list.forEach((a) => knownAlertIdsRef.current!.add(a.id));
          if (newestUnread) {
            setLiveToast(newestUnread);
            setTimeout(() => {
              setLiveToast((curr) => (curr?.id === newestUnread.id ? null : curr));
            }, 8000);
          }
        }
      },
      (err) => console.error('Admin alerts listener error:', err)
    );

    return () => {
      unsubOrders();
      unsubAlerts();
    };
  }, [authReady, isAuthorizedAdmin]);

  const displayedChannels = useMemo(() => {
    if (firestoreChannels.length > 0) return firestoreChannels;
    return getPreviewChannels();
  }, [firestoreChannels]);

  const isPreviewCatalog = !channelsLoading && firestoreChannels.length === 0;
  const unreadAlertCount = useMemo(
    () => alerts.filter((a) => !a.isRead).length,
    [alerts]
  );

  const jumpToFilterSection = (filter: MarketplaceFilterTab, sectionId: string) => {
    setCatalogFilter(filter);
    if (activeView !== 'marketplace') {
      setActiveView('marketplace');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        onJumpToBudget={() => jumpToFilterSection('budget', 'catalog')}
        onJumpToMidRange={() => jumpToFilterSection('mid_range', 'mid-range-tier')}
        unreadAlertCount={unreadAlertCount}
        isAdminSignedIn={isAuthorizedAdmin}
      />

      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100%-2rem)] bg-[#0F172A] text-white border border-slate-700 rounded-xl p-4 shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-semibold">
                  New UTR Alert · {formatInr(liveToast.amountInr)}
                </div>
                <p className="text-xs text-slate-300 mt-0.5 truncate">
                  {liveToast.buyerName} — {liveToast.channelName}
                </p>
                <p className="font-mono text-xs text-amber-300 mt-1">
                  UTR: {liveToast.utrNumber}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveToast(null);
              setActiveView('admin');
            }}
            className="mt-3 w-full py-2 rounded-lg bg-[#C81E1E] text-white text-xs font-semibold hover:bg-[#A51616] transition-colors cursor-pointer"
          >
            Open in Admin Panel
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'marketplace' ? (
          <MarketplaceView
            channels={displayedChannels}
            loading={channelsLoading}
            isPreviewCatalog={isPreviewCatalog}
            activeFilter={catalogFilter}
            onChangeFilter={setCatalogFilter}
            onBuyNow={(channel) => setSelectedChannel(channel)}
            onViewStats={(channel) => setStatsChannel(channel)}
            onOpenAdmin={() => {
              setActiveView('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <AdminPanel
            user={user}
            authReady={authReady}
            isAuthorizedAdmin={isAuthorizedAdmin}
            channels={firestoreChannels}
            orders={orders}
            alerts={alerts}
            onBackToStore={() => setActiveView('marketplace')}
          />
        )}
      </main>

      <ChannelStatsModal
        channel={statsChannel}
        onClose={() => setStatsChannel(null)}
        onBuyNow={(channel) => setSelectedChannel(channel)}
      />

      <CheckoutModal
        channel={selectedChannel}
        onClose={() => setSelectedChannel(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
