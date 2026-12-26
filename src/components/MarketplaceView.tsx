import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Eye,
  Headphones,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  ChannelListing,
  getDefaultThumbnailForNiche,
  PAYEE_NAME,
  PAYEE_UPI_ID,
  SUPPORT_PHONE,
  SUPPORT_PHONE_DIGITS,
} from '../types';
import { formatInr, formatSubscribers } from '../lib/validation';
import { ChannelCard } from './ChannelCard';

export type MarketplaceFilterTab =
  | 'all'
  | 'budget'
  | 'mid_range'
  | 'gaming'
  | 'shorts_edu'
  | 'monetized_ready';

interface MarketplaceViewProps {
  channels: ChannelListing[];
  loading: boolean;
  isPreviewCatalog: boolean;
  activeFilter: MarketplaceFilterTab;
  onChangeFilter: (filter: MarketplaceFilterTab) => void;
  onBuyNow: (channel: ChannelListing) => void;
  onViewStats: (channel: ChannelListing) => void;
  onOpenAdmin: () => void;
}

const FILTER_TABS: { id: MarketplaceFilterTab; label: string }[] = [
  { id: 'all', label: 'All Channels' },
  { id: 'budget', label: 'Budget Starter ₹200+' },
  { id: 'mid_range', label: '5,000–10,000 Subscribers' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'shorts_edu', label: 'Shorts / Facts / Education' },
  { id: 'monetized_ready', label: 'Monetized / Watch-Time Ready' },
];

const FAQ_ITEMS = [
  {
    q: 'How quickly will I be contacted after submitting my 12-digit UTR?',
    a: 'As soon as you submit your UTR number, an instant alert is logged inside our live Admin Panel. We cross-check the payment against bank records and contact you on WhatsApp, Phone, or Telegram—typically within 15 to 45 minutes during working hours (9 AM – 10 PM IST).',
  },
  {
    q: 'Are ₹200 starter channels safe and strike-free?',
    a: 'Yes. Every starter channel starts clean with zero active community guidelines or copyright strikes. Budget channels give new Indian creators an aged handle and ready upload history without paying agency markups.',
  },
  {
    q: 'How does ownership transfer work for 5K–10K subscriber channels?',
    a: 'All transfers happen through official Google Brand Account Primary Ownership invitation. You are added as a Manager first, and once Google’s standard 7-day cooling window completes, Primary Ownership is transferred cleanly to your own Gmail ID.',
  },
  {
    q: 'Which UPI apps are accepted on the QR checkout?',
    a: 'You can pay directly via PhonePe, Google Pay, Paytm, BHIM, or any Indian bank UPI app using the exact-amount QR code or by copying UPI ID 9416087331@thecardco (Payee: Sangam).',
  },
  {
    q: 'What if I entered the wrong UTR number by mistake?',
    a: 'Simply message Sangam on WhatsApp at +91 94160 87331 with your payment screenshot and the channel name. We will locate the transaction and update your order immediately.',
  },
];

export function MarketplaceView({
  channels,
  loading,
  isPreviewCatalog,
  activeFilter,
  onChangeFilter,
  onBuyNow,
  onViewStats,
  onOpenAdmin,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channels.filter((ch) => {
      if (activeFilter === 'budget' && ch.priceInr > 999 && ch.tier !== 'starter') return false;
      if (
        activeFilter === 'mid_range' &&
        !(ch.subscribers >= 5000 && ch.subscribers <= 10000) &&
        ch.tier !== 'mid_range'
      )
        return false;
      if (activeFilter === 'gaming' && ch.niche.toLowerCase() !== 'gaming') return false;
      if (
        activeFilter === 'shorts_edu' &&
        !['Motivation & Shorts', 'Education', 'Devotional & Music'].includes(ch.niche)
      )
        return false;
      if (
        activeFilter === 'monetized_ready' &&
        !['Monetized', 'Watch-Time Complete'].includes(ch.monetizationStatus)
      )
        return false;

      if (!q) return true;
      return (
        ch.name.toLowerCase().includes(q) ||
        ch.handle.toLowerCase().includes(q) ||
        ch.niche.toLowerCase().includes(q) ||
        ch.monetizationStatus.toLowerCase().includes(q) ||
        (ch.growthType ?? '').toLowerCase().includes(q)
      );
    });
  }, [channels, activeFilter, searchQuery]);

  const midRangeChannels = useMemo(
    () => channels.filter((c) => c.subscribers >= 5000 && c.subscribers <= 10000),
    [channels]
  );

  const starterMinPrice = useMemo(() => {
    const prices = channels.map((c) => c.priceInr);
    return prices.length ? Math.min(...prices) : 200;
  }, [channels]);

  const featuredSample = useMemo(() => {
    return (
      channels.find(
        (c) =>
          c.subscribers >= 5000 &&
          c.subscribers <= 10000 &&
          c.availability === 'available'
      ) ??
      channels[0] ??
      null
    );
  }, [channels]);

  const featuredThumb = featuredSample
    ? featuredSample.thumbnailUrl || getDefaultThumbnailForNiche(featuredSample.niche)
    : '';

  const supportWhatsAppHref = `https://wa.me/${SUPPORT_PHONE_DIGITS}?text=${encodeURIComponent(
    'Namaste Sangam, I have a question about buying or selling a YouTube channel on CreatorHaat.'
  )}`;

  return (
    <div>
      {/* HERO SECTION */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 xl:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#C81E1E] mb-3">
                India’s Trusted Channel Desk · Starter Listings from ₹200
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-slate-900 leading-[1.08]">
                Buy and sell verified YouTube channels with full stats.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Every channel shows real preview photography, 28-day views, watch hours, and clean strike history—from{' '}
                <strong className="text-slate-900 font-semibold">
                  {formatInr(starterMinPrice)} starter handles
                </strong>{' '}
                to established{' '}
                <strong className="text-slate-900 font-semibold">
                  5,000–10,000 subscriber
                </strong>{' '}
                channels with direct UPI QR checkout.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#C81E1E] text-white text-sm font-semibold hover:bg-[#A51616] transition-colors min-h-[48px] cursor-pointer"
                >
                  Browse Channels
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilter('mid_range');
                    document
                      .getElementById('mid-range-tier')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                >
                  5K–10K Channels
                </button>
                <a
                  href={supportWhatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 text-sm font-semibold text-slate-700 hover:text-[#15803D] transition-colors min-h-[48px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Sell Your Channel
                </a>
              </div>
            </div>

            {/* Right Featured Visual Channel Card */}
            <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center">
              {featuredSample && (
                <div className="bg-[#0F172A] text-white rounded-2xl overflow-hidden border border-slate-800 shadow-lg flex flex-col h-full">
                  <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden shrink-0">
                    {!heroImgFailed ? (
                      <img
                        src={featuredThumb}
                        alt={featuredSample.name}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className={`w-full h-full object-cover ${
                          featuredThumb.startsWith('/assets/aistudio/') ? 'object-[center_14%]' : 'object-center'
                        }`}
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-black/30 to-transparent" />
                    <div className="absolute top-3.5 left-3.5">
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#C81E1E] text-white">
                        Featured Listing
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-200 truncate">
                          {featuredSample.niche} · {featuredSample.monetizationStatus}
                        </div>
                        <h2 className="font-display text-2xl font-bold text-white leading-tight mt-0.5 truncate">
                          {featuredSample.name}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                    <div className="grid grid-cols-3 gap-4 pb-5 border-b border-white/10">
                      <div>
                        <div className="text-[11px] text-slate-400">Subscribers</div>
                        <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                          {formatSubscribers(featuredSample.subscribers)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">28d Views</div>
                        <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                          {typeof featuredSample.recentViews28d === 'number'
                            ? formatSubscribers(featuredSample.recentViews28d)
                            : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Watch Hrs</div>
                        <div className="font-mono text-xl font-semibold tabular-nums text-white mt-0.5">
                          {featuredSample.watchHours.toLocaleString('en-IN')}h
                        </div>
                      </div>
                    </div>

                    <div className="pt-5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-slate-400">Direct UPI Price</div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-white">
                          {formatInr(featuredSample.priceInr)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewStats(featuredSample)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/20 text-white text-xs font-semibold hover:bg-white/10 transition-colors cursor-pointer min-h-[42px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Stats
                        </button>
                        <button
                          type="button"
                          onClick={() => onBuyNow(featuredSample)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C81E1E] text-white text-xs font-semibold hover:bg-[#A51616] transition-colors cursor-pointer min-h-[42px]"
                        >
                          Buy Now
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Trust Indicators Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Verified Listings
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Clean strike history, real watch-time snapshots, and verified subscriber brackets.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Clear Handover Steps
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Official Google Brand Account Manager to Primary Ownership transfer to your Gmail.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Fast Support
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Live Admin UTR alert system with typical WhatsApp/Call follow-up in 15–45 minutes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FULL MARKETPLACE CATALOG */}
      <section
        id="catalog"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 scroll-mt-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Channel Marketplace
            </h2>
            <p className="text-base text-slate-600 mt-1.5">
              Compare photos, subscriber count, 28-day views, watch hours, and INR pricing before checkout.
            </p>
          </div>
          {isPreviewCatalog && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-xs font-medium text-[#C81E1E] hover:underline self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              Preview catalog shown — Owner can publish listings in Admin Panel
            </button>
          )}
        </div>

        {/* Requested Filter Tabs + Search */}
        <div className="space-y-4 mb-8">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeFilter(tab.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  activeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search channel title, niche, growth type, or handle…"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] min-h-[42px]"
              />
            </div>
            <div className="text-xs sm:text-sm text-slate-500 font-mono tabular-nums">
              Showing {filteredChannels.length} of {channels.length} channels
            </div>
          </div>
        </div>

        {/* Responsive Catalog Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[420px] rounded-xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : filteredChannels.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <h3 className="font-display text-xl font-bold text-slate-900">
              No channels match this filter
            </h3>
            <p className="text-sm text-slate-600 mt-2 mb-5">
              Switch back to All Channels or clear your search term to explore all listings.
            </p>
            <button
              type="button"
              onClick={() => {
                onChangeFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              Show All Channels
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredChannels.map((channel) => (
              <ChannelCard
                key={channel.id}
                channel={channel}
                onBuyNow={onBuyNow}
                onViewStats={onViewStats}
              />
            ))}
          </div>
        )}
      </section>

      {/* DEDICATED 5,000 TO 10,000 SUBSCRIBERS SECTION */}
      <section
        id="mid-range-tier"
        className="bg-white border-y border-slate-200 py-14 sm:py-16 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-sm font-semibold text-[#C81E1E] mb-1.5">
                Dedicated Mid-Range Collection
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                5,000 to 10,000 Subscribers
              </h2>
              <p className="text-base text-slate-600 mt-1.5 max-w-2xl">
                Established Hindi and Indian creator audiences with high 28-day views, watch-time completion, and clean strike status for faster monetization growth.
              </p>
            </div>
            <div className="text-sm text-slate-500 font-mono tabular-nums">
              {midRangeChannels.length} channels in this bracket
            </div>
          </div>

          {midRangeChannels.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              No 5K–10K subscriber channels are listed right now. Message us on WhatsApp for fresh off-market stock.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {midRangeChannels.map((channel) => (
                <ChannelCard
                  key={`mid-${channel.id}`}
                  channel={channel}
                  onBuyNow={onBuyNow}
                  onViewStats={onViewStats}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* HOW IT WORKS + SAFETY GUIDELINES */}
      <section
        id="how-it-works"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 scroll-mt-20"
      >
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            How It Works
          </h2>
          <p className="text-base text-slate-600 mt-2">
            Simple, transparent 3-step purchase flow built for instant Indian UPI payments.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12 border-b border-slate-200">
          <div>
            <div className="font-mono text-sm font-semibold text-[#C81E1E] mb-2">01.</div>
            <h3 className="font-display text-xl font-bold text-slate-900">Choose Channel</h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              Browse ₹200 starter channels or 5K–10K subscriber growth channels. Click Full Stats to verify 28-day views, watch hours, and age before buying.
            </p>
          </div>
          <div>
            <div className="font-mono text-sm font-semibold text-[#C81E1E] mb-2">02.</div>
            <h3 className="font-display text-xl font-bold text-slate-900">Scan QR &amp; Pay</h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              Pay the exact INR price via PhonePe, GPay, Paytm, or BHIM using the pre-filled QR or merchant UPI ID{' '}
              <span className="font-mono text-slate-900">{PAYEE_UPI_ID}</span> ({PAYEE_NAME}).
            </p>
          </div>
          <div>
            <div className="font-mono text-sm font-semibold text-[#C81E1E] mb-2">03.</div>
            <h3 className="font-display text-xl font-bold text-slate-900">
              Submit UTR for Admin Alert &amp; Contact
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              Enter your name, WhatsApp/Phone/Telegram contact, and 12-digit UTR ID. Our Admin Panel receives an instant alert and we contact you to complete the Brand Account transfer.
            </p>
          </div>
        </div>

        {/* Safety & Transfer Guidelines */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#15803D] mb-2">
              <ShieldCheck className="w-4 h-4" />
              Safety &amp; Transfer Guidelines
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-900">
              Safe handoff rules for every buyer
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              We never ask for your personal Gmail password. Follow these four safeguards during every YouTube channel transaction.
            </p>
          </div>

          <ul className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-sm text-slate-700">
            <li className="border-t border-slate-200 pt-4">
              <strong className="block text-slate-900 font-semibold mb-1">
                Verify Payee Name Before Paying
              </strong>
              Confirm the UPI recipient displays <strong>{PAYEE_NAME}</strong> and{' '}
              <span className="font-mono">{PAYEE_UPI_ID}</span> inside your payment app.
            </li>
            <li className="border-t border-slate-200 pt-4">
              <strong className="block text-slate-900 font-semibold mb-1">
                Always Keep Your 12-Digit UTR
              </strong>
              Your bank UTR / Ref ID is proof of transfer and is matched directly against our bank statement before handoff.
            </li>
            <li className="border-t border-slate-200 pt-4">
              <strong className="block text-slate-900 font-semibold mb-1">
                Official Brand Account Transfer
              </strong>
              Channels are moved cleanly to your own Gmail ID using YouTube’s official Manager → Primary Owner invite.
            </li>
            <li className="border-t border-slate-200 pt-4">
              <strong className="block text-slate-900 font-semibold mb-1">
                Private Contact Protection
              </strong>
              Your phone number, Telegram handle, and UTR are stored securely for owner verification only—never listed publicly.
            </li>
          </ul>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section
        id="faq"
        className="bg-white border-t border-slate-200 py-14 sm:py-16 scroll-mt-20"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 text-center mb-10">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="font-display text-base sm:text-lg font-semibold text-slate-900">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* STRUCTURED FOOTER */}
      <footer id="contact" className="bg-[#0F172A] text-white scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-4">
              <div className="font-display text-2xl font-bold tracking-tight">CreatorHaat</div>
              <p className="text-sm text-slate-400 leading-relaxed mt-3 max-w-sm">
                India’s marketplace for buying and selling verified YouTube channels—from ₹200 starter handles to 5K–10K subscriber creator channels.
              </p>
            </div>

            <div className="md:col-span-2 space-y-2 text-sm">
              <div className="font-semibold text-white mb-2.5">Quick Links</div>
              <button
                type="button"
                onClick={() => {
                  onChangeFilter('budget');
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="block text-slate-400 hover:text-white cursor-pointer"
              >
                Budget ₹200+
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeFilter('mid_range');
                  document.getElementById('mid-range-tier')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="block text-slate-400 hover:text-white cursor-pointer"
              >
                5K–10K Channels
              </button>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="block text-slate-400 hover:text-white cursor-pointer"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })}
                className="block text-slate-400 hover:text-white cursor-pointer"
              >
                FAQ
              </button>
            </div>

            <div className="md:col-span-3 space-y-2 text-sm">
              <div className="font-semibold text-white mb-2.5">Direct Payment &amp; Contact</div>
              <div className="text-slate-300">Payee Name: {PAYEE_NAME}</div>
              <div className="text-slate-300 font-mono text-xs sm:text-sm">UPI: {PAYEE_UPI_ID}</div>
              <div className="text-slate-300 font-mono text-xs sm:text-sm">Phone: {SUPPORT_PHONE}</div>
              <div className="text-slate-400 text-xs">9:00 AM – 10:00 PM IST</div>
            </div>

            <div className="md:col-span-3 flex flex-col gap-3">
              <a
                href={supportWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-emerald-700 transition-colors min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
              <a
                href={`tel:+${SUPPORT_PHONE_DIGITS}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/20 text-white text-sm font-semibold hover:bg-white/10 transition-colors min-h-[44px]"
              >
                <Phone className="w-4 h-4" />
                Call {SUPPORT_PHONE}
              </a>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} CreatorHaat. All rights reserved.</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Owner Admin Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
