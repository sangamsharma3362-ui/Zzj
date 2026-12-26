export type ChannelTier = 'starter' | 'growth' | 'mid_range';

export type MonetizationStatus =
  | 'Ready for Setup'
  | 'Watch-Time Partial'
  | 'Watch-Time Complete'
  | 'Monetized';

export type StrikeStatus = 'Clean - 0 Strikes' | 'Warning Cleared';

export type ChannelAvailability = 'available' | 'reserved' | 'sold';

export type ContactChannel = 'WhatsApp' | 'Phone' | 'Telegram';

export type OrderStatus =
  | 'UTR Submitted - Pending Verification'
  | 'Pending'
  | 'Verified'
  | 'Completed'
  | 'Rejected';

export type WebhookStatus =
  | 'Logged in Admin Panel'
  | 'Webhook Triggered'
  | 'SMS API Pending Config';

export interface ChannelListing {
  id: string;
  name: string;
  handle: string;
  niche: string;
  subscribers: number;
  tier: ChannelTier;
  monetizationStatus: MonetizationStatus;
  watchHours: number;
  priceInr: number;
  originalPriceInr?: number;
  ageMonths: number;
  strikesStatus: StrikeStatus;
  shortDescription: string;
  thumbnailUrl?: string;
  recentViews28d?: number;
  growthType?: string;
  availability: ChannelAvailability;
  featured: boolean;
  ownerUid: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  isPreviewOnly?: boolean;
}

export interface ChannelFormInput {
  name: string;
  handle: string;
  niche: string;
  subscribers: number;
  tier: ChannelTier;
  monetizationStatus: MonetizationStatus;
  watchHours: number;
  priceInr: number;
  originalPriceInr?: number;
  ageMonths: number;
  strikesStatus: StrikeStatus;
  shortDescription: string;
  thumbnailUrl?: string;
  recentViews28d?: number;
  growthType?: string;
  availability: ChannelAvailability;
  featured: boolean;
}

export interface BuyerOrder {
  id: string;
  channelId: string;
  channelName: string;
  channelSubscribers: number;
  amountInr: number;
  buyerName: string;
  contact: string;
  contactChannel: ContactChannel;
  utrNumber: string;
  payeeUpiId: '9416087331@thecardco';
  status: OrderStatus;
  adminNotes: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface AdminAlert {
  id: string;
  orderId: string;
  buyerName: string;
  contact: string;
  contactChannel: ContactChannel;
  channelName: string;
  amountInr: number;
  utrNumber: string;
  smsLogText: string;
  webhookStatus: WebhookStatus;
  isRead: boolean;
  createdAt?: Date | null;
}

export interface AdminSettings {
  smsWebhookEnabled: boolean;
  webhookLabel: string;
  adminPhone: string;
  adminWhatsApp: string;
  updatedBy: string;
  updatedAt?: Date | null;
}

export const PAYEE_NAME = 'Sangam';
export const PAYEE_UPI_ID = '9416087331@thecardco' as const;
export const OWNER_EMAIL = 'sangamsharma3362@gmail.com';
export const SUPPORT_PHONE = '+91 94160 87331';
export const SUPPORT_PHONE_DIGITS = '919416087331';
export const UPLOADED_QR_PATH = '/assets/aistudio/Screenshot_20261226-173716_88ae0e2d.png';
export const UTR_CONFIRMATION_HI =
  'आपका UTR सबमिट हो गया है। एडमिन को अलर्ट भेज दिया गया है, जल्द ही आपसे संपर्क किया जाएगा।';
export const SCAN_QR_LABEL_HI = 'पेमेंट के लिए QR कोड स्कैन करें';
export const SCAN_QR_LABEL_EN = 'Payment ke liye QR code scan karein';

export const THUMBNAIL_PRESETS = [
  {
    label: 'Shorts & Facts Studio',
    url: '/src/assets/images/thumb_shorts_facts_1798288005522.jpg',
    niches: ['Motivation & Shorts', 'Devotional & Music', 'Entertainment', 'Vlogs & Lifestyle'],
  },
  {
    label: 'Gaming & Esports Desk',
    url: '/src/assets/images/thumb_gaming_esports_1798288006050.jpg',
    niches: ['Gaming'],
  },
  {
    label: 'Tech & Reviews Setup',
    url: '/src/assets/images/thumb_tech_reviews_1798288004623.jpg',
    niches: ['Tech & Reviews'],
  },
  {
    label: 'Education & Study Desk',
    url: '/src/assets/images/thumb_education_study_1798288004366.jpg',
    niches: ['Education', 'Health & Fitness'],
  },
  {
    label: 'Cricket & Sports Pitch',
    url: '/src/assets/images/thumb_cricket_sports_1798288006531.jpg',
    niches: ['Cricket & Sports'],
  },
  {
    label: 'Finance & Business Desk',
    url: '/src/assets/images/thumb_finance_rupee_1798288007410.jpg',
    niches: ['Finance & News'],
  },
] as const;

export function getDefaultThumbnailForNiche(niche: string): string {
  const match = THUMBNAIL_PRESETS.find((preset) =>
    (preset.niches as readonly string[]).includes(niche)
  );
  return match?.url ?? THUMBNAIL_PRESETS[0].url;
}

export const GROWTH_TYPE_OPTIONS = [
  'Organic Shorts',
  'Search & SEO',
  'Long-Form Organic',
  'Mixed Shorts + Long',
  'Fresh Aged Handle',
] as const;

export const CHANNEL_NICHES = [
  'Tech & Reviews',
  'Gaming',
  'Motivation & Shorts',
  'Education',
  'Entertainment',
  'Vlogs & Lifestyle',
  'Finance & News',
  'Devotional & Music',
  'Health & Fitness',
  'Cricket & Sports',
] as const;

export const MONETIZATION_OPTIONS: MonetizationStatus[] = [
  'Ready for Setup',
  'Watch-Time Partial',
  'Watch-Time Complete',
  'Monetized',
];

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'UTR Submitted - Pending Verification',
  'Pending',
  'Verified',
  'Completed',
  'Rejected',
];
