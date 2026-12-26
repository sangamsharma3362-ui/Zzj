import { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Eye, ShieldCheck } from 'lucide-react';
import { ChannelListing, getDefaultThumbnailForNiche } from '../types';
import { formatInr, formatSubscribers } from '../lib/validation';

interface ChannelCardProps {
  channel: ChannelListing;
  onBuyNow: (channel: ChannelListing) => void;
  onViewStats: (channel: ChannelListing) => void;
}

function getMonetizationMeta(status: ChannelListing['monetizationStatus']) {
  switch (status) {
    case 'Monetized':
      return { color: 'text-[#15803D]', Icon: CheckCircle2 };
    case 'Watch-Time Complete':
      return { color: 'text-[#15803D]', Icon: CheckCircle2 };
    case 'Watch-Time Partial':
      return { color: 'text-[#B45309]', Icon: Clock };
    default:
      return { color: 'text-slate-600', Icon: ShieldCheck };
  }
}

export function ChannelCard({ channel, onBuyNow, onViewStats }: ChannelCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { color: statusColor, Icon: StatusIcon } = getMonetizationMeta(channel.monetizationStatus);
  const isAvailable = channel.availability === 'available';
  const thumbnailSrc = channel.thumbnailUrl || getDefaultThumbnailForNiche(channel.niche);

  const highlightLabel = !isAvailable
    ? channel.availability === 'reserved'
      ? 'Reserved'
      : 'Sold Out'
    : channel.subscribers >= 5000 && channel.subscribers <= 10000
      ? '5K–10K Zone'
      : channel.priceInr <= 500
        ? 'Budget Pick'
        : 'Available';

  return (
    <article className="group flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      {/* Sharp 16:9 photo thumbnail with measured scrim */}
      <div className="relative aspect-[16/9] w-full bg-[#0F172A] overflow-hidden shrink-0">
        {!imgFailed ? (
          <img
            src={thumbnailSrc}
            alt={`${channel.name} — ${channel.niche} YouTube channel`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
              thumbnailSrc.startsWith('/assets/aistudio/') ? 'object-[center_14%]' : 'object-center'
            }`}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#1E293B] flex items-center justify-center p-4 text-center">
            <span className="font-display text-lg font-bold text-white/90">{channel.name}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />

        {/* Single crisp status overlay */}
        <div className="absolute top-3 left-3">
          <span
            className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-md shadow-xs ${
              !isAvailable
                ? 'bg-slate-900/90 text-slate-200'
                : highlightLabel === '5K–10K Zone'
                  ? 'bg-[#C81E1E] text-white'
                  : highlightLabel === 'Budget Pick'
                    ? 'bg-white text-slate-900'
                    : 'bg-[#15803D] text-white'
            }`}
          >
            {highlightLabel}
          </span>
        </div>

        {/* Bottom thumbnail anchor metric */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <span className="text-xs font-medium text-white/90 truncate">{channel.niche}</span>
          <span className="font-mono text-sm font-semibold tabular-nums shrink-0">
            {formatSubscribers(channel.subscribers)} subs
          </span>
        </div>
      </div>

      {/* Card body */}
      <div className="flex-1 flex flex-col p-4 sm:p-5">
        <div className="min-w-0">
          <div className="font-mono text-[11px] text-slate-500 truncate">{channel.handle}</div>
          <h3 className="font-display text-lg font-bold text-slate-900 leading-snug mt-0.5 truncate">
            {channel.name}
          </h3>
        </div>

        {/* Complete compact metrics table */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-slate-100 pt-3.5 mt-3.5 mb-4">
          <div>
            <dt className="text-slate-500">28-Day Views</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
              {typeof channel.recentViews28d === 'number'
                ? formatSubscribers(channel.recentViews28d)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Watch Hours</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
              {channel.watchHours.toLocaleString('en-IN')}h
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Age &amp; Growth</dt>
            <dd className="font-medium text-slate-800 mt-0.5 truncate">
              {channel.ageMonths}m · {channel.growthType || 'Organic'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Monetization</dt>
            <dd className={`font-semibold mt-0.5 flex items-center gap-1 truncate ${statusColor}`}>
              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{channel.monetizationStatus}</span>
            </dd>
          </div>
        </dl>

        {/* Price + Actions */}
        <div className="mt-auto pt-3.5 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 leading-none">
                {formatInr(channel.priceInr)}
              </span>
              {channel.originalPriceInr && channel.originalPriceInr > channel.priceInr && (
                <span className="font-mono text-xs tabular-nums text-slate-400 line-through">
                  {formatInr(channel.originalPriceInr)}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium text-slate-500">{channel.strikesStatus}</span>
          </div>

          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              onClick={() => onViewStats(channel)}
              className="col-span-5 inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              Full Stats
            </button>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => onBuyNow(channel)}
              className={`col-span-7 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C81E1E] ${
                isAvailable
                  ? 'bg-[#C81E1E] text-white hover:bg-[#A51616] cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isAvailable ? (
                <>
                  Buy Now
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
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
    </article>
  );
}
