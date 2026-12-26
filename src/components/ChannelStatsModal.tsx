import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { ChannelListing, getDefaultThumbnailForNiche } from '../types';
import { formatInr, formatSubscribers } from '../lib/validation';

interface ChannelStatsModalProps {
  channel: ChannelListing | null;
  onClose: () => void;
  onBuyNow: (channel: ChannelListing) => void;
}

export function ChannelStatsModal({
  channel,
  onClose,
  onBuyNow,
}: ChannelStatsModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [channel?.id]);

  useEffect(() => {
    if (!channel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [channel, onClose]);

  if (!channel) return null;

  const thumbnailSrc = channel.thumbnailUrl || getDefaultThumbnailForNiche(channel.niche);
  const isAvailable = channel.availability === 'available';
  const tierLabel =
    channel.subscribers >= 5000 && channel.subscribers <= 10000
      ? '5K–10K Zone'
      : channel.priceInr <= 500
        ? 'Budget Starter'
        : 'Growth Tier';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200 shadow-2xl">
        {/* Hero Thumbnail Preview */}
        <div
          className={`relative w-full bg-[#0F172A] overflow-hidden shrink-0 ${
            thumbnailSrc.startsWith('/assets/aistudio/')
              ? 'h-[340px] sm:h-[380px] bg-black'
              : 'aspect-[16/9]'
          }`}
        >
          {!imgFailed ? (
            <img
              src={thumbnailSrc}
              alt={`${channel.name} YouTube channel preview`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full ${
                thumbnailSrc.startsWith('/assets/aistudio/')
                  ? 'object-contain'
                  : 'object-cover'
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/70 font-display text-2xl font-bold">
              {channel.name}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close channel stats"
            className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-black/65 text-white hover:bg-black/85 inline-flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 text-white pointer-events-none">
            <div className="text-xs font-medium text-white/85 mb-1">
              {tierLabel} · {channel.niche} · {channel.handle}
            </div>
            <h2
              id="stats-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold leading-tight"
            >
              {channel.name}
            </h2>
          </div>
        </div>

        {/* Scrollable Details */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {channel.shortDescription}
          </p>

          {/* Complete Channel Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                Subscribers
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 mt-1">
                {channel.subscribers.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Eye className="w-3.5 h-3.5" />
                28-Day Views
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 mt-1">
                {typeof channel.recentViews28d === 'number'
                  ? formatSubscribers(channel.recentViews28d)
                  : 'N/A'}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                Watch Hours
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 mt-1">
                {channel.watchHours.toLocaleString('en-IN')}h
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Calendar className="w-3.5 h-3.5" />
                Channel Age
              </div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 mt-1">
                {channel.ageMonths} months
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <TrendingUp className="w-3.5 h-3.5" />
                Growth Type
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-1.5">
                {channel.growthType || 'Organic Growth'}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5" />
                Strike Record
              </div>
              <div className="text-sm font-semibold text-[#15803D] mt-1.5">
                {channel.strikesStatus}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-700 border-t border-slate-200 pt-4">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>
              Monetization Status: <strong className="text-slate-900">{channel.monetizationStatus}</strong> · Transfer via official Google Brand Account invite.
            </span>
          </div>
        </div>

        {/* Contiguous bottom action bar */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 sm:px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="text-xs text-slate-500">Direct Price</div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                {formatInr(channel.priceInr)}
              </span>
              {channel.originalPriceInr && channel.originalPriceInr > channel.priceInr && (
                <span className="font-mono text-xs text-slate-400 line-through">
                  {formatInr(channel.originalPriceInr)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => {
              onClose();
              onBuyNow(channel);
            }}
            className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-colors min-h-[46px] whitespace-nowrap ${
              isAvailable
                ? 'bg-[#C81E1E] text-white hover:bg-[#A51616] cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isAvailable ? (
              <>
                Buy Now — {formatInr(channel.priceInr)}
                <ArrowRight className="w-4 h-4" />
              </>
            ) : channel.availability === 'reserved' ? (
              'Reserved'
            ) : (
              'Sold Out'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
