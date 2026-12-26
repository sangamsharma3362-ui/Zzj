import { FormEvent, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  Check,
  CheckCheck,
  Database,
  Edit3,
  ExternalLink,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import {
  AdminAlert,
  BuyerOrder,
  CHANNEL_NICHES,
  ChannelAvailability,
  ChannelFormInput,
  ChannelListing,
  ChannelTier,
  getDefaultThumbnailForNiche,
  GROWTH_TYPE_OPTIONS,
  MONETIZATION_OPTIONS,
  ORDER_STATUS_OPTIONS,
  OrderStatus,
  OWNER_EMAIL,
  PAYEE_UPI_ID,
  SUPPORT_PHONE,
  StrikeStatus,
  THUMBNAIL_PRESETS,
} from '../types';
import { signInAdminWithGoogle, signOutAdmin } from '../lib/firebase';
import { STARTER_CHANNELS_SEED } from '../data/starterChannels';
import {
  createChannel,
  deleteChannel,
  deleteOrderAndAlert,
  loadAdminSettings,
  markAlertRead,
  markAllAlertsRead,
  publishSeedChannelById,
  saveAdminSettings,
  seedStarterChannels,
  updateChannel,
  updateOrderStatusAndNotes,
} from '../lib/firestore';
import {
  buildBuyerTelegramHref,
  buildBuyerTelHref,
  buildBuyerWhatsAppHref,
  formatInr,
  formatSubscribers,
  formatTimestamp,
  validateChannelForm,
} from '../lib/validation';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  channels: ChannelListing[];
  orders: BuyerOrder[];
  alerts: AdminAlert[];
  onBackToStore: () => void;
}

type AdminTab = 'alerts' | 'orders' | 'channels' | 'webhook';

const EMPTY_CHANNEL_FORM: ChannelFormInput = {
  name: '',
  handle: '@',
  niche: 'Tech & Reviews',
  subscribers: 200,
  tier: 'starter',
  monetizationStatus: 'Ready for Setup',
  watchHours: 50,
  recentViews28d: 8500,
  growthType: 'Fresh Aged Handle',
  priceInr: 200,
  originalPriceInr: 399,
  ageMonths: 4,
  strikesStatus: 'Clean - 0 Strikes',
  shortDescription: '',
  thumbnailUrl: THUMBNAIL_PRESETS[2].url,
  availability: 'available',
  featured: false,
};

function getOrderStatusStyle(status: OrderStatus): string {
  switch (status) {
    case 'Verified':
    case 'Completed':
      return 'text-[#15803D] bg-emerald-50 border-emerald-200';
    case 'Rejected':
      return 'text-[#B91C1C] bg-red-50 border-red-200';
    default:
      return 'text-[#B45309] bg-amber-50 border-amber-200';
  }
}

export function AdminPanel({
  user,
  authReady,
  isAuthorizedAdmin,
  channels,
  orders,
  alerts,
  onBackToStore,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('alerts');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [pendingDeleteOrderId, setPendingDeleteOrderId] = useState<string | null>(null);
  const [pendingDeleteChannelId, setPendingDeleteChannelId] = useState<string | null>(null);

  // Channel Editor
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [channelForm, setChannelForm] = useState<ChannelFormInput>(EMPTY_CHANNEL_FORM);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [savingChannel, setSavingChannel] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Order note edits
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Webhook status & settings
  const [serverWebhookConfigured, setServerWebhookConfigured] = useState<boolean | null>(null);
  const [serverWebhookProvider, setServerWebhookProvider] = useState<string>('Checking…');
  const [smsWebhookEnabled, setSmsWebhookEnabled] = useState(true);
  const [webhookLabel, setWebhookLabel] = useState('Fast2SMS / WhatsApp Hook');
  const [adminPhone, setAdminPhone] = useState(SUPPORT_PHONE);
  const [adminWhatsApp, setAdminWhatsApp] = useState(SUPPORT_PHONE);
  const [savingSettings, setSavingSettings] = useState(false);

  const liveChannels = useMemo(
    () => channels.filter((c) => !c.isPreviewOnly),
    [channels]
  );

  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.isRead), [alerts]);

  const metrics = useMemo(() => {
    const pendingOrders = orders.filter(
      (o) => o.status === 'UTR Submitted - Pending Verification' || o.status === 'Pending'
    ).length;
    const revenue = orders
      .filter((o) => o.status === 'Verified' || o.status === 'Completed')
      .reduce((sum, o) => sum + o.amountInr, 0);
    return {
      totalOrders: orders.length,
      pendingOrders,
      unreadAlerts: unreadAlerts.length,
      liveChannels: liveChannels.length,
      verifiedRevenue: revenue,
    };
  }, [orders, unreadAlerts.length, liveChannels.length]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        order.buyerName.toLowerCase().includes(q) ||
        order.contact.toLowerCase().includes(q) ||
        order.channelName.toLowerCase().includes(q) ||
        order.utrNumber.includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    fetch('/api/webhook/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; provider?: string } | null) => {
        if (data) {
          setServerWebhookConfigured(Boolean(data.configured));
          setServerWebhookProvider(data.provider || 'Not configured');
        }
      })
      .catch(() => {
        setServerWebhookConfigured(false);
        setServerWebhookProvider('Unable to reach server webhook status');
      });

    loadAdminSettings()
      .then((settings) => {
        if (settings) {
          setSmsWebhookEnabled(settings.smsWebhookEnabled);
          setWebhookLabel(settings.webhookLabel || 'Fast2SMS / WhatsApp Hook');
          setAdminPhone(settings.adminPhone || SUPPORT_PHONE);
          setAdminWhatsApp(settings.adminWhatsApp || SUPPORT_PHONE);
        }
      })
      .catch((err) => console.error('Could not load admin settings:', err));
  }, [isAuthorizedAdmin]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      console.error('Admin sign-in failed:', err);
      setAuthError('Google sign-in was cancelled or blocked. Please allow popups and try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const openCreateEditor = (preset?: 'starter' | 'mid_range') => {
    setEditingChannelId(null);
    setChannelError(null);
    if (preset === 'mid_range') {
      setChannelForm({
        ...EMPTY_CHANNEL_FORM,
        subscribers: 6500,
        tier: 'mid_range',
        monetizationStatus: 'Watch-Time Complete',
        watchHours: 4100,
        recentViews28d: 128000,
        growthType: 'Organic Shorts',
        priceInr: 4999,
        originalPriceInr: 6800,
        ageMonths: 14,
        thumbnailUrl: THUMBNAIL_PRESETS[0].url,
      });
    } else {
      setChannelForm(EMPTY_CHANNEL_FORM);
    }
    setEditorOpen(true);
  };

  const openEditEditor = (ch: ChannelListing) => {
    setEditingChannelId(ch.id);
    setChannelError(null);
    setChannelForm({
      name: ch.name,
      handle: ch.handle,
      niche: ch.niche,
      subscribers: ch.subscribers,
      tier: ch.tier,
      monetizationStatus: ch.monetizationStatus,
      watchHours: ch.watchHours,
      recentViews28d: ch.recentViews28d ?? 0,
      growthType: ch.growthType ?? 'Organic Shorts',
      priceInr: ch.priceInr,
      originalPriceInr: ch.originalPriceInr ?? 0,
      ageMonths: ch.ageMonths,
      strikesStatus: ch.strikesStatus,
      shortDescription: ch.shortDescription,
      thumbnailUrl: ch.thumbnailUrl ?? getDefaultThumbnailForNiche(ch.niche),
      availability: ch.availability,
      featured: ch.featured,
    });
    setEditorOpen(true);
  };

  const handleSaveChannel = async (e: FormEvent) => {
    e.preventDefault();
    setChannelError(null);

    const validationError = validateChannelForm(channelForm);
    if (validationError) {
      setChannelError(validationError);
      return;
    }

    setSavingChannel(true);
    try {
      if (editingChannelId) {
        await updateChannel(editingChannelId, channelForm);
        showToast(`Updated "${channelForm.name.trim()}"`);
      } else {
        await createChannel(channelForm);
        showToast(`Published "${channelForm.name.trim()}"`);
      }
      setEditorOpen(false);
      setEditingChannelId(null);
    } catch (err) {
      console.error('Channel save failed:', err);
      setChannelError('Failed to save listing. Check your admin permissions and field values.');
    } finally {
      setSavingChannel(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterChannels();
      showToast(`Published ${count} starter & 5K–10K channels to Firestore.`);
    } catch (err) {
      console.error('Seed failed:', err);
      showToast('Could not publish starter catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickAvailability = async (ch: ChannelListing, availability: ChannelAvailability) => {
    try {
      await updateChannel(ch.id, {
        name: ch.name,
        handle: ch.handle,
        niche: ch.niche,
        subscribers: ch.subscribers,
        tier: ch.tier,
        monetizationStatus: ch.monetizationStatus,
        watchHours: ch.watchHours,
        recentViews28d: ch.recentViews28d,
        growthType: ch.growthType,
        priceInr: ch.priceInr,
        originalPriceInr: ch.originalPriceInr,
        ageMonths: ch.ageMonths,
        strikesStatus: ch.strikesStatus,
        shortDescription: ch.shortDescription,
        thumbnailUrl: ch.thumbnailUrl,
        availability,
        featured: ch.featured,
      });
      showToast(`Marked "${ch.name}" as ${availability}.`);
    } catch (err) {
      console.error('Availability update failed:', err);
      showToast('Failed to update availability.');
    }
  };

  const handleOrderStatusChange = async (order: BuyerOrder, status: OrderStatus) => {
    try {
      await updateOrderStatusAndNotes(order.id, status, order.adminNotes);
      showToast(`Order ${order.utrNumber} updated to ${status}.`);
    } catch (err) {
      console.error('Order status update failed:', err);
      showToast('Failed to update order status.');
    }
  };

  const handleSaveNotes = async (order: BuyerOrder) => {
    try {
      await updateOrderStatusAndNotes(order.id, order.status, notesDraft);
      setEditingNotesId(null);
      showToast('Saved admin note.');
    } catch (err) {
      console.error('Notes update failed:', err);
      showToast('Failed to save note.');
    }
  };

  const handleSaveWebhookSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveAdminSettings({
        smsWebhookEnabled,
        webhookLabel,
        adminPhone,
        adminWhatsApp,
      });
      showToast('Alert settings saved.');
    } catch (err) {
      console.error('Failed to save settings:', err);
      showToast('Failed to save alert settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  // --- Auth Loading Gate ---
  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <p className="text-sm text-slate-600">Checking owner session…</p>
      </div>
    );
  }

  // --- Sign-In Gate ---
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Protected Admin Panel
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mt-2 mb-6">
            Sign in with the verified owner Google account (<span className="font-mono text-xs text-slate-800">{OWNER_EMAIL}</span>) to manage YouTube channel listings, inspect UTR alerts, and contact buyers.
          </p>

          {authError && (
            <div className="mb-4 text-sm text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="w-full py-3 px-5 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer min-h-[46px] disabled:opacity-60"
          >
            {signingIn ? 'Opening Google Sign-In…' : 'Sign in with Google'}
          </button>
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full mt-3 py-2.5 px-4 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Return to Marketplace
          </button>
        </div>
      </div>
    );
  }

  // --- Non-Owner Rejection ---
  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-[#C81E1E] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Access Restricted</h1>
          <p className="text-sm text-slate-600 leading-relaxed mt-2 mb-6">
            Signed in as <strong>{user.email}</strong>. This dashboard is restricted to the marketplace owner to protect customer phone numbers and UTR payment records.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => signOutAdmin()}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer min-h-[44px]"
            >
              Sign out & switch account
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="w-full py-2.5 px-4 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Back to Marketplace
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Top dashboard header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Owner Dashboard · {user.email} · UPI {PAYEE_UPI_ID}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Admin Panel & Live UTR Alerts
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {liveChannels.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C81E1E] text-white text-sm font-semibold hover:bg-[#A51616] transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Publishing…' : `Publish Starter Catalog (${STARTER_CHANNELS_SEED.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateEditor('starter')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Channel
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Feedback banner */}
      {feedbackBanner && (
        <div className="mt-4 bg-emerald-50 border border-emerald-200 text-[#15803D] rounded-lg px-4 py-2.5 text-sm font-medium flex items-center justify-between gap-2">
          <span>{feedbackBanner}</span>
          <button type="button" onClick={() => setFeedbackBanner(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Flat KPI Row */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 divide-x divide-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="text-xs text-slate-500">Unread Alerts</div>
          <div className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${metrics.unreadAlerts > 0 ? 'text-[#C81E1E]' : 'text-slate-900'}`}>
            {metrics.unreadAlerts}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-slate-500">Pending UTRs</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#B45309] mt-1">
            {metrics.pendingOrders}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Orders</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {metrics.totalOrders}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-slate-500">Live Listings</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {metrics.liveChannels}
          </div>
        </div>
        <div className="p-4 sm:p-5 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500">Verified Revenue</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">
            {formatInr(metrics.verifiedRevenue)}
          </div>
        </div>
      </div>

      {/* Tab selector */}
      <div className="mt-6 flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-full sm:w-fit overflow-x-auto">
        {(
          [
            { id: 'alerts', label: `Alerts & SMS Log (${unreadAlerts.length})` },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'channels', label: `Channels (${liveChannels.length})` },
            { id: 'webhook', label: 'SMS / Webhook' },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: REAL-TIME ALERTS & SMS LOGS */}
      {activeTab === 'alerts' && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Incoming UTR Alert & SMS Log
            </h2>
            {unreadAlerts.length > 0 && (
              <button
                type="button"
                onClick={() => markAllAlertsRead(unreadAlerts.map((a) => a.id))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                Mark all read
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <Bell className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                No UTR alerts yet
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                Whenever a buyer scans your UPI QR and submits a 12-digit UTR number, the real-time notification and SMS log appear here instantly.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const waHref = buildBuyerWhatsAppHref(
                  alert.contact,
                  alert.channelName,
                  alert.utrNumber,
                  alert.amountInr
                );
                const telHref = buildBuyerTelHref(alert.contact);
                const tgHref = buildBuyerTelegramHref(alert.contact);

                return (
                  <article
                    key={alert.id}
                    className={`bg-white border rounded-xl p-5 transition-colors ${
                      alert.isRead ? 'border-slate-200' : 'border-[#C81E1E] ring-1 ring-[#C81E1E]/15'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="min-w-0 space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className={alert.isRead ? 'text-slate-500 font-medium' : 'text-[#C81E1E] font-semibold'}>
                            {alert.isRead ? 'Acknowledged' : 'New UTR Alert'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatTimestamp(alert.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{alert.webhookStatus}</span>
                        </div>

                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                          <h3 className="font-display text-lg font-bold text-slate-900">
                            {alert.buyerName}
                          </h3>
                          <span className="font-mono text-lg font-semibold tabular-nums text-[#C81E1E]">
                            {formatInr(alert.amountInr)}
                          </span>
                          <span className="text-sm text-slate-700 font-medium">
                            {alert.channelName}
                          </span>
                        </div>

                        <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            {alert.contactChannel}: <strong className="text-slate-900 font-mono">{alert.contact}</strong>
                          </span>
                          <span>
                            UTR: <strong className="text-slate-900 font-mono tracking-wide">{alert.utrNumber}</strong>
                          </span>
                        </div>

                        <p className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 break-words">
                          SMS Log: {alert.smsLogText}
                        </p>
                      </div>

                      <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0 lg:w-44">
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-emerald-800 transition-colors min-h-[38px]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp Buyer
                          </a>
                        )}
                        {telHref && (
                          <a
                            href={telHref}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors min-h-[38px]"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Call Buyer
                          </a>
                        )}
                        {alert.contactChannel === 'Telegram' && tgHref && (
                          <a
                            href={tgHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors min-h-[38px]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Open Telegram
                          </a>
                        )}
                        {!alert.isRead && (
                          <button
                            type="button"
                            onClick={() => markAlertRead(alert.id, true)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-medium hover:bg-slate-100 cursor-pointer min-h-[38px]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Mark Read
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ORDERS */}
      {activeTab === 'orders' && (
        <section className="mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search buyer, UTR, channel, contact…"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>

            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
              aria-label="Filter orders by status"
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
              No matching orders found.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3">Buyer & Contact</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">UTR & Time</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredOrders.map((order) => {
                      const waHref = buildBuyerWhatsAppHref(
                        order.contact,
                        order.channelName,
                        order.utrNumber,
                        order.amountInr
                      );
                      const telHref = buildBuyerTelHref(order.contact);
                      const tgHref = buildBuyerTelegramHref(order.contact);

                      return (
                        <tr key={order.id} className="hover:bg-slate-50/70 align-top">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-900">{order.buyerName}</div>
                            <div className="font-mono text-xs text-slate-600 mt-0.5">
                              {order.contactChannel}: {order.contact}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-slate-900">{order.channelName}</div>
                            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              {formatSubscribers(order.channelSubscribers)} subs
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {formatInr(order.amountInr)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-mono font-semibold text-slate-900 tracking-wide">
                              {order.utrNumber}
                            </div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                              {formatTimestamp(order.createdAt)}
                            </div>
                            {editingNotesId === order.id ? (
                              <div className="mt-2 flex items-center gap-1.5">
                                <input
                                  type="text"
                                  maxLength={400}
                                  value={notesDraft}
                                  onChange={(e) => setNotesDraft(e.target.value)}
                                  placeholder="Internal note…"
                                  className="text-xs px-2 py-1 border border-slate-300 rounded w-44"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveNotes(order)}
                                  className="text-xs font-semibold text-[#15803D] hover:underline cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingNotesId(null)}
                                  className="text-xs text-slate-500 hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNotesId(order.id);
                                  setNotesDraft(order.adminNotes);
                                }}
                                className="mt-1 text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                              >
                                {order.adminNotes ? `Note: ${order.adminNotes}` : 'Add note'}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleOrderStatusChange(order, e.target.value as OrderStatus)
                              }
                              aria-label={`Change status for order ${order.utrNumber}`}
                              className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border cursor-pointer max-w-[190px] ${getOrderStatusStyle(order.status)}`}
                            >
                              {ORDER_STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Message buyer on WhatsApp"
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-emerald-50 text-[#15803D] hover:bg-emerald-100 border border-emerald-200"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                              )}
                              {telHref && (
                                <a
                                  href={telHref}
                                  title="Call buyer"
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-slate-100 text-slate-800 hover:bg-slate-200"
                                >
                                  <Phone className="w-4 h-4" />
                                </a>
                              )}
                              {order.contactChannel === 'Telegram' && tgHref && (
                                <a
                                  href={tgHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Message on Telegram"
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-sky-50 text-sky-700 hover:bg-sky-100"
                                >
                                  <Send className="w-4 h-4" />
                                </a>
                              )}
                              {pendingDeleteOrderId === order.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteOrderAndAlert(order.id);
                                      setPendingDeleteOrderId(null);
                                      showToast('Order deleted.');
                                    }}
                                    className="px-2 py-1 text-xs font-semibold bg-[#C81E1E] text-white rounded cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteOrderId(null)}
                                    className="px-1.5 py-1 text-xs text-slate-500 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteOrderId(order.id)}
                                  title="Delete order"
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CHANNELS CRUD */}
      {activeTab === 'channels' && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              YouTube Channel Listings
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {liveChannels.length > 0 && !liveChannels.some((c) => c.id === 'ch_mid_toonhub_799') && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true);
                    try {
                      await publishSeedChannelById('ch_mid_toonhub_799');
                      showToast('Published "Toon Hub India" (₹799) to Firestore.');
                    } catch (err) {
                      console.error('Publish Toon Hub failed:', err);
                      showToast('Could not publish Toon Hub India.');
                    } finally {
                      setSeeding(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#C81E1E] text-white text-xs font-semibold hover:bg-[#A51616] cursor-pointer min-h-[38px]"
                >
                  {seeding ? 'Publishing…' : '+ Publish Toon Hub India (₹799)'}
                </button>
              )}
              <button
                type="button"
                onClick={() => openCreateEditor('starter')}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer min-h-[38px]"
              >
                + ₹200 Starter
              </button>
              <button
                type="button"
                onClick={() => openCreateEditor('mid_range')}
                className="px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer min-h-[38px]"
              >
                + 5K–10K Channel
              </button>
            </div>
          </div>

          {liveChannels.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <Database className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                Your Firestore catalog is empty
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto mb-5">
                Publish all {STARTER_CHANNELS_SEED.length} starter &amp; 5K–10K channels (including Toon Hub India at ₹799) in one click so buyers can check out immediately, or add your own custom channel.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedCatalog}
                  className="px-5 py-2.5 rounded-lg bg-[#C81E1E] text-white text-sm font-semibold hover:bg-[#A51616] cursor-pointer"
                >
                  {seeding ? 'Publishing…' : `Publish Starter Catalog (${STARTER_CHANNELS_SEED.length} Channels)`}
                </button>
                <button
                  type="button"
                  onClick={() => openCreateEditor('starter')}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Add Custom Channel
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Niche & Status</th>
                      <th className="px-4 py-3 text-right">Subscribers</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3">Availability</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {liveChannels.map((ch) => (
                      <tr key={ch.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-16 aspect-[16/9] rounded-md overflow-hidden bg-slate-900 border border-slate-200 shrink-0">
                              <img
                                src={ch.thumbnailUrl || getDefaultThumbnailForNiche(ch.niche)}
                                alt={ch.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{ch.name}</div>
                              <div className="font-mono text-xs text-slate-500 truncate">{ch.handle}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-slate-800">{ch.niche}</div>
                          <div className="text-xs text-slate-500">{ch.monetizationStatus}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900">
                          {ch.subscribers.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatInr(ch.priceInr)}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={ch.availability}
                            onChange={(e) =>
                              handleQuickAvailability(ch, e.target.value as ChannelAvailability)
                            }
                            aria-label={`Availability for ${ch.name}`}
                            className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 cursor-pointer"
                          >
                            <option value="available">Available</option>
                            <option value="reserved">Reserved</option>
                            <option value="sold">Sold</option>
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditEditor(ch)}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                              title="Edit channel"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {pendingDeleteChannelId === ch.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteChannel(ch.id);
                                    setPendingDeleteChannelId(null);
                                    showToast(`Deleted "${ch.name}".`);
                                  }}
                                  className="px-2 py-1 text-xs font-semibold bg-[#C81E1E] text-white rounded cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteChannelId(null)}
                                  className="px-1.5 py-1 text-xs text-slate-500 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteChannelId(ch.id)}
                                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 cursor-pointer"
                                title="Delete channel"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: SMS / WHATSAPP WEBHOOK HOOK */}
      {activeTab === 'webhook' && (
        <section className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                <Webhook className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Real SMS / WhatsApp Webhook Hook
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Server endpoint <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">POST /api/webhook/utr-alert</code> automatically forwards every verified UTR alert to your configured HTTPS webhook secret (<code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">SMS_WEBHOOK_URL</code>).
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Server Webhook Status</span>
                <span className={`font-semibold ${serverWebhookConfigured ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                  {serverWebhookConfigured ? 'Connected' : 'Pending Env Secret'}
                </span>
              </div>
              <p className="text-xs text-slate-600">{serverWebhookProvider}</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Outgoing JSON Payload (Compatible with Fast2SMS, Twilio, Make, n8n, Zapier)
              </h3>
              <pre className="font-mono text-xs bg-[#0F172A] text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
{`{
  "event": "utr_submitted",
  "orderId": "ord_...",
  "buyerName": "Rohit Verma",
  "contact": "9876543210",
  "contactChannel": "WhatsApp",
  "channelName": "Sankalp Talks India",
  "amountInr": 5499,
  "utrNumber": "436128495012",
  "payeeUpiId": "9416087331@thecardco",
  "message": "CreatorHaat UTR Alert | ...",
  "timestamp": "2026-12-26T12:00:00.000Z"
}`}
              </pre>
            </div>
          </div>

          <form onSubmit={handleSaveWebhookSettings} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Owner Alert Preferences
            </h3>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Gateway Label
              </label>
              <input
                type="text"
                maxLength={80}
                value={webhookLabel}
                onChange={(e) => setWebhookLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Owner Phone Number
              </label>
              <input
                type="text"
                maxLength={20}
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Owner WhatsApp Number
              </label>
              <input
                type="text"
                maxLength={20}
                value={adminWhatsApp}
                onChange={(e) => setAdminWhatsApp(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={smsWebhookEnabled}
                onChange={(e) => setSmsWebhookEnabled(e.target.checked)}
                className="w-4 h-4 rounded accent-[#C81E1E]"
              />
              Enable SMS / WhatsApp webhook dispatch on UTR submit
            </label>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer min-h-[42px]"
            >
              {savingSettings ? 'Saving…' : 'Save Alert Preferences'}
            </button>

            <p className="text-xs text-slate-500 flex items-start gap-1.5">
              <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              To keep API keys private, configure <code className="font-mono">SMS_WEBHOOK_URL</code> and optional <code className="font-mono">SMS_WEBHOOK_SECRET</code> inside the project Secrets panel.
            </p>
          </form>
        </section>
      )}

      {/* CHANNEL CREATE / EDIT MODAL */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveChannel}
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {editingChannelId ? 'Edit Channel Listing' : 'Add YouTube Channel'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Channel Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={channelForm.name}
                  onChange={(e) => setChannelForm({ ...channelForm, name: e.target.value })}
                  placeholder="e.g. Daily Hindi Facts Hub"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">YouTube Handle</label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={channelForm.handle}
                  onChange={(e) => setChannelForm({ ...channelForm, handle: e.target.value })}
                  placeholder="@channelhandle"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category / Niche</label>
                <select
                  value={channelForm.niche}
                  onChange={(e) => setChannelForm({ ...channelForm, niche: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {CHANNEL_NICHES.map((niche) => (
                    <option key={niche} value={niche}>{niche}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subscribers Count</label>
                <input
                  type="number"
                  required
                  min={50}
                  max={10000000}
                  value={channelForm.subscribers}
                  onChange={(e) => {
                    const subs = Math.max(0, Number(e.target.value) || 0);
                    const autoTier: ChannelTier =
                      subs >= 5000 ? 'mid_range' : subs >= 1000 ? 'growth' : 'starter';
                    setChannelForm({ ...channelForm, subscribers: subs, tier: autoTier });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Price (₹ INR, min ₹200)</label>
                <input
                  type="number"
                  required
                  min={200}
                  max={500000}
                  value={channelForm.priceInr}
                  onChange={(e) => setChannelForm({ ...channelForm, priceInr: Number(e.target.value) || 200 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Original Price (₹, optional)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={channelForm.originalPriceInr ?? 0}
                  onChange={(e) => setChannelForm({ ...channelForm, originalPriceInr: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monetization / Watch-Time</label>
                <select
                  value={channelForm.monetizationStatus}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      monetizationStatus: e.target.value as ChannelFormInput['monetizationStatus'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {MONETIZATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Watch Hours</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  value={channelForm.watchHours}
                  onChange={(e) => setChannelForm({ ...channelForm, watchHours: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">28-Day Recent Views</label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  value={channelForm.recentViews28d ?? 0}
                  onChange={(e) => setChannelForm({ ...channelForm, recentViews28d: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Growth Type</label>
                <select
                  value={channelForm.growthType ?? 'Organic Shorts'}
                  onChange={(e) => setChannelForm({ ...channelForm, growthType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {GROWTH_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Channel Age (months)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={240}
                  value={channelForm.ageMonths}
                  onChange={(e) => setChannelForm({ ...channelForm, ageMonths: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Strikes Status</label>
                <select
                  value={channelForm.strikesStatus}
                  onChange={(e) =>
                    setChannelForm({ ...channelForm, strikesStatus: e.target.value as StrikeStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Clean - 0 Strikes">Clean - 0 Strikes</option>
                  <option value="Warning Cleared">Warning Cleared</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Channel Thumbnail / Banner Photo
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={channelForm.thumbnailUrl ?? ''}
                  onChange={(e) => setChannelForm({ ...channelForm, thumbnailUrl: e.target.value })}
                  placeholder="https://... or select a preset thumbnail below"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                  {THUMBNAIL_PRESETS.map((preset) => {
                    const active = channelForm.thumbnailUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setChannelForm({ ...channelForm, thumbnailUrl: preset.url })}
                        title={preset.label}
                        className={`relative aspect-[16/9] rounded-md overflow-hidden border-2 transition-all cursor-pointer ${
                          active ? 'border-[#C81E1E] ring-2 ring-[#C81E1E]/30' : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Short Description</label>
                <textarea
                  required
                  rows={3}
                  minLength={10}
                  maxLength={240}
                  value={channelForm.shortDescription}
                  onChange={(e) => setChannelForm({ ...channelForm, shortDescription: e.target.value })}
                  placeholder="Describe niche, audience language, Shorts/long-form focus, and transfer readiness."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tier Group</label>
                <select
                  value={channelForm.tier}
                  onChange={(e) => setChannelForm({ ...channelForm, tier: e.target.value as ChannelTier })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="starter">Starter (from ₹200)</option>
                  <option value="growth">Growth (1K–4.9K subs)</option>
                  <option value="mid_range">Mid-Range (5K–10K subs)</option>
                </select>
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={channelForm.featured}
                    onChange={(e) => setChannelForm({ ...channelForm, featured: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#C81E1E]"
                  />
                  Highlight in Featured slots
                </label>
              </div>
            </div>

            {channelError && (
              <div className="mx-6 mb-4 text-sm text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {channelError}
              </div>
            )}

            <div className="border-t border-slate-200 px-6 py-4 flex items-center justify-end gap-3 bg-slate-50 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingChannel}
                className="px-5 py-2 rounded-lg bg-[#C81E1E] text-white text-sm font-semibold hover:bg-[#A51616] cursor-pointer disabled:opacity-60"
              >
                {savingChannel ? 'Saving…' : editingChannelId ? 'Save Changes' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
