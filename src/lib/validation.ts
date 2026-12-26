import { ChannelFormInput, ContactChannel, PAYEE_NAME, PAYEE_UPI_ID } from '../types';

// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  channelName: { min: 3, max: 80 },
  channelHandle: { min: 2, max: 50, pattern: /^@[a-zA-Z0-9._-]+$/ },
  channelNiche: { min: 2, max: 40 },
  subscribers: { min: 50, max: 10000000 },
  watchHours: { min: 0, max: 100000 },
  priceInr: { min: 200, max: 500000 },
  ageMonths: { min: 1, max: 240 },
  shortDescription: { min: 10, max: 240 },
  thumbnailUrl: { max: 400 },
  recentViews28d: { min: 0, max: 500000000 },
  growthType: { max: 40 },
  buyerName: { min: 2, max: 80 },
  contact: { min: 5, max: 60 },
  utrNumber: { exact: 12, pattern: /^[0-9]{12}$/ },
  adminNotes: { max: 400 },
  smsLogText: { min: 10, max: 400 },
  webhookLabel: { max: 80 },
  phoneSetting: { max: 20 },
  idPattern: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatSubscribers(count: number): string {
  if (count >= 100000) {
    return `${(count / 100000).toFixed(count % 100000 === 0 ? 0 : 1)}L`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count % 1000 === 0 ? 0 : 1)}K`;
  }
  return count.toLocaleString('en-IN');
}

export function formatTimestamp(date?: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function buildUpiPaymentUri(amountInr: number, channelName?: string): string {
  const params = new URLSearchParams({
    pa: PAYEE_UPI_ID,
    pn: PAYEE_NAME,
    cu: 'INR',
    am: String(Math.round(amountInr)),
  });
  if (channelName) {
    params.set('tn', `CreatorHaat ${channelName.slice(0, 28)}`);
  }
  return `upi://pay?${params.toString()}`;
}

export function validateUtrSubmission(input: {
  buyerName: string;
  contact: string;
  contactChannel: ContactChannel;
  utrNumber: string;
}): string | null {
  const name = input.buyerName.trim();
  const contact = input.contact.trim();
  const utr = input.utrNumber.replace(/\D/g, '');

  if (name.length < FIELD_LIMITS.buyerName.min || name.length > FIELD_LIMITS.buyerName.max) {
    return `Please enter buyer name (${FIELD_LIMITS.buyerName.min}–${FIELD_LIMITS.buyerName.max} characters).`;
  }
  if (contact.length < FIELD_LIMITS.contact.min || contact.length > FIELD_LIMITS.contact.max) {
    return `Please enter a valid mobile number, WhatsApp number, or Telegram username.`;
  }
  if (!FIELD_LIMITS.utrNumber.pattern.test(utr)) {
    return 'Please enter the exact 12-digit UTR / UPI Transaction Reference number.';
  }
  return null;
}

export function isValidThumbnailUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > FIELD_LIMITS.thumbnailUrl.max) return false;
  return trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/') || trimmed.startsWith('https://');
}

export function validateChannelForm(input: ChannelFormInput): string | null {
  const name = input.name.trim();
  const handle = input.handle.trim();
  const niche = input.niche.trim();
  const desc = input.shortDescription.trim();

  if (name.length < FIELD_LIMITS.channelName.min || name.length > FIELD_LIMITS.channelName.max) {
    return `Channel name must be ${FIELD_LIMITS.channelName.min}–${FIELD_LIMITS.channelName.max} characters.`;
  }
  if (
    handle.length < FIELD_LIMITS.channelHandle.min ||
    handle.length > FIELD_LIMITS.channelHandle.max ||
    !FIELD_LIMITS.channelHandle.pattern.test(handle)
  ) {
    return 'Channel handle must start with @ and contain only letters, numbers, dots, underscores, or hyphens.';
  }
  if (niche.length < FIELD_LIMITS.channelNiche.min || niche.length > FIELD_LIMITS.channelNiche.max) {
    return `Niche must be ${FIELD_LIMITS.channelNiche.min}–${FIELD_LIMITS.channelNiche.max} characters.`;
  }
  if (!Number.isInteger(input.subscribers) || input.subscribers < FIELD_LIMITS.subscribers.min || input.subscribers > FIELD_LIMITS.subscribers.max) {
    return 'Subscribers count must be a whole number of at least 50.';
  }
  if (!Number.isInteger(input.watchHours) || input.watchHours < FIELD_LIMITS.watchHours.min || input.watchHours > FIELD_LIMITS.watchHours.max) {
    return 'Watch hours must be a whole number between 0 and 1,00,000.';
  }
  if (
    input.recentViews28d !== undefined &&
    input.recentViews28d !== null &&
    (!Number.isInteger(input.recentViews28d) || input.recentViews28d < FIELD_LIMITS.recentViews28d.min || input.recentViews28d > FIELD_LIMITS.recentViews28d.max)
  ) {
    return '28-day views must be a valid whole number.';
  }
  if (!Number.isInteger(input.priceInr) || input.priceInr < FIELD_LIMITS.priceInr.min || input.priceInr > FIELD_LIMITS.priceInr.max) {
    return 'Price must be at least ₹200.';
  }
  if (
    input.originalPriceInr !== undefined &&
    input.originalPriceInr !== null &&
    (!Number.isInteger(input.originalPriceInr) || input.originalPriceInr < 0 || input.originalPriceInr > FIELD_LIMITS.priceInr.max)
  ) {
    return 'Original reference price must be a valid whole number.';
  }
  if (!Number.isInteger(input.ageMonths) || input.ageMonths < FIELD_LIMITS.ageMonths.min || input.ageMonths > FIELD_LIMITS.ageMonths.max) {
    return 'Channel age must be between 1 and 240 months.';
  }
  if (desc.length < FIELD_LIMITS.shortDescription.min || desc.length > FIELD_LIMITS.shortDescription.max) {
    return `Description must be ${FIELD_LIMITS.shortDescription.min}–${FIELD_LIMITS.shortDescription.max} characters.`;
  }
  if (input.thumbnailUrl && !isValidThumbnailUrl(input.thumbnailUrl)) {
    return 'Thumbnail URL must start with https:// or use a built-in preset image.';
  }
  if (input.growthType && input.growthType.trim().length > FIELD_LIMITS.growthType.max) {
    return `Growth type must be under ${FIELD_LIMITS.growthType.max} characters.`;
  }
  return null;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildBuyerWhatsAppHref(contact: string, channelName: string, utrNumber: string, amountInr: number): string | null {
  const phone = normalizeIndianPhone(contact);
  if (phone.length < 10) return null;
  const text = encodeURIComponent(
    `Namaste! This is Sangam from CreatorHaat. We received your order for "${channelName}" (${formatInr(amountInr)}) with UTR ${utrNumber}. Let's complete verification and channel transfer.`
  );
  return `https://wa.me/${phone}?text=${text}`;
}

export function buildBuyerTelegramHref(contact: string): string | null {
  const cleaned = contact.trim().replace(/^@/, '');
  if (!/^[a-zA-Z0-9_]{5,32}$/.test(cleaned)) return null;
  return `https://t.me/${cleaned}`;
}

export function buildBuyerTelHref(contact: string): string | null {
  const digits = contact.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const e164 = digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return `tel:${e164}`;
}

export function generateSafeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}
