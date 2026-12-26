import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ChannelListing,
  ContactChannel,
  getDefaultThumbnailForNiche,
  PAYEE_NAME,
  PAYEE_UPI_ID,
  SCAN_QR_LABEL_EN,
  SCAN_QR_LABEL_HI,
  SUPPORT_PHONE_DIGITS,
  UPLOADED_QR_PATH,
  UTR_CONFIRMATION_HI,
  WebhookStatus,
} from '../types';
import { submitOrderWithAlert } from '../lib/firestore';
import {
  buildUpiPaymentUri,
  formatInr,
  formatSubscribers,
  validateUtrSubmission,
} from '../lib/validation';

interface CheckoutModalProps {
  channel: ChannelListing | null;
  onClose: () => void;
}

export function CheckoutModal({ channel, onClose }: CheckoutModalProps) {
  const [buyerName, setBuyerName] = useState('');
  const [contact, setContact] = useState('');
  const [contactChannel, setContactChannel] = useState<ContactChannel>('WhatsApp');
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrView, setQrView] = useState<'dynamic' | 'uploaded'>('dynamic');
  const [submittedResult, setSubmittedResult] = useState<{
    orderId: string;
    webhookStatus: WebhookStatus;
    webhookMessage: string;
    utr: string;
    name: string;
    contact: string;
  } | null>(null);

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

  useEffect(() => {
    setBuyerName('');
    setContact('');
    setContactChannel('WhatsApp');
    setUtrNumber('');
    setCopiedUpi(false);
    setErrorMsg(null);
    setSubmittedResult(null);
    setQrView('dynamic');
  }, [channel?.id]);

  if (!channel) return null;

  const upiUri = buildUpiPaymentUri(channel.priceInr, channel.name);
  const cleanUtr = utrNumber.replace(/\D/g, '').slice(0, 12);
  const thumbnailSrc = channel.thumbnailUrl || getDefaultThumbnailForNiche(channel.niche);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(PAYEE_UPI_ID);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2200);
    } catch {
      setErrorMsg(`Copy failed. Please copy manually: ${PAYEE_UPI_ID}`);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const validationError = validateUtrSubmission({
      buyerName,
      contact,
      contactChannel,
      utrNumber: cleanUtr,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    if (channel.isPreviewOnly) {
      setErrorMsg(
        'This listing is currently a catalog preview. Please sign in to the Admin Panel and click "Publish Starter Catalog" first, or contact Sangam directly on WhatsApp.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitOrderWithAlert({
        channel,
        buyerName,
        contact,
        contactChannel,
        utrNumber: cleanUtr,
      });
      setSubmittedResult({
        orderId: res.orderId,
        webhookStatus: res.webhookStatus,
        webhookMessage: res.webhookMessage,
        utr: cleanUtr,
        name: buyerName.trim(),
        contact: contact.trim(),
      });
    } catch (err) {
      console.error('Order submission failed:', err);
      setErrorMsg(
        'Could not save your UTR right now. Please verify the channel is still available or message us on WhatsApp with your UTR number.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const ownerWhatsAppHref = submittedResult
    ? `https://wa.me/${SUPPORT_PHONE_DIGITS}?text=${encodeURIComponent(
        `Namaste Sangam, maine "${channel.name}" (${formatInr(channel.priceInr)}) ke liye UTR submit kar diya hai.\nOrder ID: ${submittedResult.orderId}\nUTR: ${submittedResult.utr}\nName: ${submittedResult.name}\nContact: ${submittedResult.contact}`
      )}`
    : `https://wa.me/${SUPPORT_PHONE_DIGITS}?text=${encodeURIComponent(
        `Namaste Sangam, I want to buy "${channel.name}" (${formatInr(channel.priceInr)}) from CreatorHaat.`
      )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full sm:max-w-3xl sm:rounded-2xl rounded-t-2xl max-h-[94vh] overflow-y-auto border border-slate-200 shadow-2xl">
        {/* Sticky modal header */}
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              {submittedResult ? 'Order Confirmed' : 'UPI QR Checkout'}
            </div>
            <h2
              id="checkout-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate mt-0.5"
            >
              {channel.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Close checkout"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected channel thumbnail + data summary strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-20 aspect-[16/9] rounded-lg overflow-hidden bg-slate-900 border border-slate-200 shrink-0">
              <img
                src={thumbnailSrc}
                alt={channel.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${
                  thumbnailSrc.startsWith('/assets/aistudio/') ? 'object-[center_14%]' : 'object-center'
                }`}
              />
            </div>
            <div className="text-xs sm:text-sm text-slate-600 min-w-0">
              <div className="font-semibold text-slate-900 truncate">
                {channel.niche} · {formatSubscribers(channel.subscribers)} subs
              </div>
              <div className="text-xs text-slate-500 truncate mt-0.5">
                {typeof channel.recentViews28d === 'number'
                  ? `${formatSubscribers(channel.recentViews28d)} views (28d) · `
                  : ''}
                {channel.watchHours.toLocaleString('en-IN')}h · {channel.monetizationStatus}
              </div>
            </div>
          </div>
          <div className="flex items-baseline gap-2 shrink-0">
            <span className="text-xs font-medium text-slate-500">Payable Amount</span>
            <span className="font-mono text-2xl font-bold tabular-nums text-[#C81E1E]">
              {formatInr(channel.priceInr)}
            </span>
          </div>
        </div>

        {submittedResult ? (
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#15803D] flex items-center justify-center mx-auto mb-4 border border-emerald-200">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <h3 className="font-display text-2xl font-bold text-slate-900 mb-3">
              UTR Submitted — Pending Verification
            </h3>
            <p className="text-base font-medium text-slate-800 max-w-lg mx-auto leading-relaxed bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-3.5 mb-6">
              {UTR_CONFIRMATION_HI}
            </p>

            <dl className="max-w-md mx-auto bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-left space-y-2.5 mb-6">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Order Reference</dt>
                <dd className="font-mono text-slate-900 truncate">{submittedResult.orderId}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Channel</dt>
                <dd className="font-medium text-slate-900 text-right">{channel.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Amount Paid</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatInr(channel.priceInr)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">UTR Number</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  {submittedResult.utr}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Admin Alert</dt>
                <dd className="text-[#15803D] font-medium text-right">
                  {submittedResult.webhookStatus}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href={ownerWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-emerald-800 transition-colors min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                Send Receipt on WhatsApp
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors min-h-[44px] cursor-pointer"
              >
                Back to Marketplace
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left column: Payment QR & Payee Details */}
            <div className="lg:col-span-6 space-y-4">
              <div>
                <p className="font-display text-lg font-bold text-slate-900 leading-snug">
                  {SCAN_QR_LABEL_HI}
                </p>
                <p className="text-sm text-slate-600 mt-0.5">{SCAN_QR_LABEL_EN}</p>
              </div>

              {/* Clean segmented switcher for mobile focus, plus side-by-side preview note */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQrView('dynamic')}
                  className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    qrView === 'dynamic'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Exact {formatInr(channel.priceInr)} QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrView('uploaded')}
                  className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    qrView === 'uploaded'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Merchant QR Image
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl bg-white p-4 flex flex-col items-center">
                {qrView === 'dynamic' ? (
                  <>
                    <div className="p-3 bg-white border border-slate-200 rounded-lg">
                      <QRCodeSVG
                        value={upiUri}
                        size={196}
                        level="M"
                        includeMargin={false}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-3 text-center">
                      Pre-filled UPI QR for <strong className="text-slate-800">{formatInr(channel.priceInr)}</strong> to {PAYEE_NAME}
                    </p>
                    <a
                      href={upiUri}
                      className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 transition-colors min-h-[42px]"
                    >
                      <Smartphone className="w-4 h-4" />
                      Open UPI App ({formatInr(channel.priceInr)})
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                ) : (
                  <>
                    <div className="w-full max-w-[230px] aspect-square rounded-lg overflow-hidden bg-black border border-slate-200 flex items-center justify-center">
                      <img
                        src={UPLOADED_QR_PATH}
                        alt={`UPI QR code for ${PAYEE_NAME} (${PAYEE_UPI_ID})`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center scale-[1.22]"
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-3 text-center">
                      Original QR for <strong className="text-slate-800">{PAYEE_UPI_ID}</strong>. Enter exact amount{' '}
                      <strong className="text-slate-800">{formatInr(channel.priceInr)}</strong> when paying.
                    </p>
                  </>
                )}

                {/* Both QR thumbnails always reachable quickly */}
                <div className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Payee Name: <strong className="text-slate-900">{PAYEE_NAME}</strong></span>
                  <button
                    type="button"
                    onClick={() => setQrView(qrView === 'dynamic' ? 'uploaded' : 'dynamic')}
                    className="text-[#C81E1E] font-medium hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {qrView === 'dynamic' ? 'View Uploaded QR' : 'Use Exact Amount QR'}
                  </button>
                </div>
              </div>

              {/* Payee UPI copy box */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">UPI ID</div>
                  <div className="font-mono text-sm font-semibold text-slate-900 truncate mt-0.5">
                    {PAYEE_UPI_ID}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 min-h-[40px]"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy UPI ID
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right column: UTR submission form */}
            <form onSubmit={handleSubmit} className="lg:col-span-6 flex flex-col gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Step 2: Submit Payment UTR
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Enter the 12-digit UTR / Ref ID from PhonePe, GPay, Paytm, or your bank app to alert our admin instantly.
                </p>
              </div>

              <div>
                <label htmlFor="buyer-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Buyer Name
                </label>
                <input
                  id="buyer-name"
                  type="text"
                  required
                  maxLength={80}
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Rohit Verma"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:border-transparent min-h-[44px]"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-800 mb-1.5">
                  Preferred Contact Method
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['WhatsApp', 'Phone', 'Telegram'] as ContactChannel[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setContactChannel(option)}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[36px] ${
                        contactChannel === option
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="buyer-contact" className="block text-sm font-medium text-slate-800 mb-1.5">
                  {contactChannel === 'Telegram' ? 'Telegram Username' : 'Mobile / WhatsApp Number'}
                </label>
                <input
                  id="buyer-contact"
                  type={contactChannel === 'Telegram' ? 'text' : 'tel'}
                  required
                  maxLength={60}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={contactChannel === 'Telegram' ? '@yourhandle' : '10-digit mobile number'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:border-transparent min-h-[44px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="buyer-utr" className="text-sm font-medium text-slate-800">
                    12-Digit UTR / Transaction ID
                  </label>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {cleanUtr.length} / 12
                  </span>
                </div>
                <input
                  id="buyer-utr"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={12}
                  value={cleanUtr}
                  onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="e.g. 436128495012"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white font-mono text-base tracking-wider tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:border-transparent min-h-[44px]"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="text-sm text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-snug"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-auto w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#C81E1E] text-white text-sm font-semibold hover:bg-[#A51616] disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C81E1E]"
              >
                {submitting ? 'Submitting UTR & Alerting Admin…' : 'Submit UTR for Admin Verification'}
              </button>

              <p className="text-xs text-slate-500 flex items-start gap-2 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  Your order details and UTR are shared strictly with the owner ({PAYEE_NAME}) for bank verification and channel ownership transfer.
                </span>
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
