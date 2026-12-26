import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { STARTER_CHANNELS_SEED } from '../data/starterChannels';
import {
  AdminAlert,
  AdminSettings,
  BuyerOrder,
  ChannelFormInput,
  ChannelListing,
  ContactChannel,
  OrderStatus,
  PAYEE_UPI_ID,
  WebhookStatus,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { formatInr, generateSafeDocId } from './validation';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapChannelDoc(id: string, data: Record<string, unknown>): ChannelListing {
  return {
    id,
    name: String(data.name ?? ''),
    handle: String(data.handle ?? ''),
    niche: String(data.niche ?? ''),
    subscribers: Number(data.subscribers ?? 0),
    tier: (data.tier as ChannelListing['tier']) ?? 'starter',
    monetizationStatus: (data.monetizationStatus as ChannelListing['monetizationStatus']) ?? 'Ready for Setup',
    watchHours: Number(data.watchHours ?? 0),
    priceInr: Number(data.priceInr ?? 200),
    originalPriceInr: typeof data.originalPriceInr === 'number' ? data.originalPriceInr : undefined,
    ageMonths: Number(data.ageMonths ?? 1),
    strikesStatus: (data.strikesStatus as ChannelListing['strikesStatus']) ?? 'Clean - 0 Strikes',
    shortDescription: String(data.shortDescription ?? ''),
    thumbnailUrl: typeof data.thumbnailUrl === 'string' && data.thumbnailUrl.trim() ? data.thumbnailUrl : undefined,
    recentViews28d: typeof data.recentViews28d === 'number' ? data.recentViews28d : undefined,
    growthType: typeof data.growthType === 'string' && data.growthType.trim() ? data.growthType : undefined,
    availability: (data.availability as ChannelListing['availability']) ?? 'available',
    featured: Boolean(data.featured),
    ownerUid: String(data.ownerUid ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapOrderDoc(id: string, data: Record<string, unknown>): BuyerOrder {
  return {
    id,
    channelId: String(data.channelId ?? ''),
    channelName: String(data.channelName ?? ''),
    channelSubscribers: Number(data.channelSubscribers ?? 0),
    amountInr: Number(data.amountInr ?? 0),
    buyerName: String(data.buyerName ?? ''),
    contact: String(data.contact ?? ''),
    contactChannel: (data.contactChannel as ContactChannel) ?? 'WhatsApp',
    utrNumber: String(data.utrNumber ?? ''),
    payeeUpiId: PAYEE_UPI_ID,
    status: (data.status as OrderStatus) ?? 'UTR Submitted - Pending Verification',
    adminNotes: String(data.adminNotes ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAlertDoc(id: string, data: Record<string, unknown>): AdminAlert {
  return {
    id,
    orderId: String(data.orderId ?? id),
    buyerName: String(data.buyerName ?? ''),
    contact: String(data.contact ?? ''),
    contactChannel: (data.contactChannel as ContactChannel) ?? 'WhatsApp',
    channelName: String(data.channelName ?? ''),
    amountInr: Number(data.amountInr ?? 0),
    utrNumber: String(data.utrNumber ?? ''),
    smsLogText: String(data.smsLogText ?? ''),
    webhookStatus: (data.webhookStatus as WebhookStatus) ?? 'Logged in Admin Panel',
    isRead: Boolean(data.isRead),
    createdAt: toDate(data.createdAt),
  };
}

function sortChannels(list: ChannelListing[]): ChannelListing[] {
  return [...list].sort((a, b) => {
    if (a.availability === 'available' && b.availability !== 'available') return -1;
    if (a.availability !== 'available' && b.availability === 'available') return 1;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return a.priceInr - b.priceInr;
  });
}

function sortByCreatedDesc<T extends { createdAt?: Date | null }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const ta = a.createdAt ? a.createdAt.getTime() : 0;
    const tb = b.createdAt ? b.createdAt.getTime() : 0;
    return tb - ta;
  });
}

export async function fetchChannels(): Promise<ChannelListing[]> {
  const path = 'channels';
  try {
    const q = query(
      collection(db, path),
      where('availability', 'in', ['available', 'reserved', 'sold']),
      limit(50)
    );
    const snap = await getDocs(q);
    return sortChannels(snap.docs.map((d) => mapChannelDoc(d.id, d.data())));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeChannels(
  onData: (channels: ChannelListing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'channels';
  const q = query(
    collection(db, path),
    where('availability', 'in', ['available', 'reserved', 'sold']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(sortChannels(snap.docs.map((d) => mapChannelDoc(d.id, d.data()))));
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    }
  );
}

export async function submitOrderWithAlert(input: {
  channel: ChannelListing;
  buyerName: string;
  contact: string;
  contactChannel: ContactChannel;
  utrNumber: string;
}): Promise<{ orderId: string; webhookStatus: WebhookStatus; webhookMessage: string }> {
  const orderId = generateSafeDocId('ord');
  const buyerName = input.buyerName.trim();
  const contact = input.contact.trim();
  const utrNumber = input.utrNumber.replace(/\D/g, '');
  const nowIso = new Date().toISOString();

  const smsLogText = `NEW UTR ALERT: ${buyerName} (${input.contactChannel}: ${contact}) submitted UTR ${utrNumber} for "${input.channel.name}" — ${formatInr(input.channel.priceInr)}.`.slice(
    0,
    400
  );

  // Check if webhook endpoint is configured ahead of batch (safe GET, no secret exposure)
  let initialWebhookStatus: WebhookStatus = 'SMS API Pending Config';
  try {
    const statusRes = await fetch('/api/webhook/status');
    if (statusRes.ok) {
      const data = (await statusRes.json()) as { configured?: boolean };
      if (data.configured) {
        initialWebhookStatus = 'Logged in Admin Panel';
      }
    }
  } catch {
    // Non-fatal; default status remains 'SMS API Pending Config'
  }

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    const alertRef = doc(db, 'admin_alerts', orderId);

    batch.set(orderRef, {
      channelId: input.channel.id,
      channelName: input.channel.name,
      channelSubscribers: Math.round(input.channel.subscribers),
      amountInr: Math.round(input.channel.priceInr),
      buyerName,
      contact,
      contactChannel: input.contactChannel,
      utrNumber,
      payeeUpiId: PAYEE_UPI_ID,
      status: 'UTR Submitted - Pending Verification',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(alertRef, {
      orderId,
      buyerName,
      contact,
      contactChannel: input.contactChannel,
      channelName: input.channel.name,
      amountInr: Math.round(input.channel.priceInr),
      utrNumber,
      smsLogText,
      webhookStatus: initialWebhookStatus,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }

  // Trigger optional real SMS / WhatsApp webhook API hook on the server
  let webhookMessage = 'Alert logged in Admin Panel.';
  let webhookStatus: WebhookStatus = initialWebhookStatus;
  try {
    const hookRes = await fetch('/api/webhook/utr-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        buyerName,
        contact,
        contactChannel: input.contactChannel,
        channelName: input.channel.name,
        amountInr: Math.round(input.channel.priceInr),
        utrNumber,
        timestamp: nowIso,
      }),
    });
    if (hookRes.ok) {
      const payload = (await hookRes.json()) as { webhookStatus?: WebhookStatus; message?: string };
      if (payload.webhookStatus) webhookStatus = payload.webhookStatus;
      if (payload.message) webhookMessage = payload.message;
    }
  } catch {
    // Non-fatal: order & admin alert are already persisted atomically in Firestore
  }

  return { orderId, webhookStatus, webhookMessage };
}

// --- Admin Channel CRUD ---
export async function createChannel(input: ChannelFormInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');
  const id = generateSafeDocId('ch');
  const path = `channels/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      handle: input.handle.trim(),
      niche: input.niche.trim(),
      subscribers: Math.round(input.subscribers),
      tier: input.tier,
      monetizationStatus: input.monetizationStatus,
      watchHours: Math.round(input.watchHours),
      priceInr: Math.round(input.priceInr),
      ageMonths: Math.round(input.ageMonths),
      strikesStatus: input.strikesStatus,
      shortDescription: input.shortDescription.trim(),
      availability: input.availability,
      featured: Boolean(input.featured),
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.originalPriceInr === 'number' && input.originalPriceInr > 0) {
      payload.originalPriceInr = Math.round(input.originalPriceInr);
    }
    if (typeof input.thumbnailUrl === 'string' && input.thumbnailUrl.trim()) {
      payload.thumbnailUrl = input.thumbnailUrl.trim().slice(0, 400);
    }
    if (typeof input.recentViews28d === 'number' && Number.isFinite(input.recentViews28d) && input.recentViews28d >= 0) {
      payload.recentViews28d = Math.round(input.recentViews28d);
    }
    if (typeof input.growthType === 'string' && input.growthType.trim()) {
      payload.growthType = input.growthType.trim().slice(0, 40);
    }
    await setDoc(doc(db, 'channels', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateChannel(id: string, input: ChannelFormInput): Promise<void> {
  const path = `channels/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      handle: input.handle.trim(),
      niche: input.niche.trim(),
      subscribers: Math.round(input.subscribers),
      tier: input.tier,
      monetizationStatus: input.monetizationStatus,
      watchHours: Math.round(input.watchHours),
      priceInr: Math.round(input.priceInr),
      ageMonths: Math.round(input.ageMonths),
      strikesStatus: input.strikesStatus,
      shortDescription: input.shortDescription.trim(),
      availability: input.availability,
      featured: Boolean(input.featured),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.originalPriceInr === 'number' && input.originalPriceInr > 0) {
      payload.originalPriceInr = Math.round(input.originalPriceInr);
    }
    if (typeof input.thumbnailUrl === 'string' && input.thumbnailUrl.trim()) {
      payload.thumbnailUrl = input.thumbnailUrl.trim().slice(0, 400);
    }
    if (typeof input.recentViews28d === 'number' && Number.isFinite(input.recentViews28d) && input.recentViews28d >= 0) {
      payload.recentViews28d = Math.round(input.recentViews28d);
    }
    if (typeof input.growthType === 'string' && input.growthType.trim()) {
      payload.growthType = input.growthType.trim().slice(0, 40);
    }
    await updateDoc(doc(db, 'channels', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteChannel(id: string): Promise<void> {
  const path = `channels/${id}`;
  try {
    await deleteDoc(doc(db, 'channels', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedStarterChannels(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_CHANNELS_SEED) {
      const ref = doc(db, 'channels', item.id);
      const data: Record<string, unknown> = {
        name: item.name,
        handle: item.handle,
        niche: item.niche,
        subscribers: item.subscribers,
        tier: item.tier,
        monetizationStatus: item.monetizationStatus,
        watchHours: item.watchHours,
        priceInr: item.priceInr,
        ageMonths: item.ageMonths,
        strikesStatus: item.strikesStatus,
        shortDescription: item.shortDescription,
        availability: item.availability,
        featured: item.featured,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (item.originalPriceInr && item.originalPriceInr > 0) {
        data.originalPriceInr = item.originalPriceInr;
      }
      if (item.thumbnailUrl) {
        data.thumbnailUrl = item.thumbnailUrl;
      }
      if (typeof item.recentViews28d === 'number') {
        data.recentViews28d = item.recentViews28d;
      }
      if (item.growthType) {
        data.growthType = item.growthType;
      }
      batch.set(ref, data);
    }
    await batch.commit();
    return STARTER_CHANNELS_SEED.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'channels');
  }
}

export async function publishSeedChannelById(seedId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');
  const item = STARTER_CHANNELS_SEED.find((c) => c.id === seedId);
  if (!item) throw new Error('Listing template not found.');
  const path = `channels/${item.id}`;
  try {
    const data: Record<string, unknown> = {
      name: item.name,
      handle: item.handle,
      niche: item.niche,
      subscribers: item.subscribers,
      tier: item.tier,
      monetizationStatus: item.monetizationStatus,
      watchHours: item.watchHours,
      priceInr: item.priceInr,
      ageMonths: item.ageMonths,
      strikesStatus: item.strikesStatus,
      shortDescription: item.shortDescription,
      availability: item.availability,
      featured: item.featured,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.originalPriceInr && item.originalPriceInr > 0) {
      data.originalPriceInr = item.originalPriceInr;
    }
    if (item.thumbnailUrl) {
      data.thumbnailUrl = item.thumbnailUrl;
    }
    if (typeof item.recentViews28d === 'number') {
      data.recentViews28d = item.recentViews28d;
    }
    if (item.growthType) {
      data.growthType = item.growthType;
    }
    await setDoc(doc(db, 'channels', item.id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Admin Orders & Live Alerts ---
export function subscribeAdminOrders(
  onData: (orders: BuyerOrder[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, path),
    where('payeeUpiId', '==', PAYEE_UPI_ID),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(sortByCreatedDesc(snap.docs.map((d) => mapOrderDoc(d.id, d.data()))));
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeAdminAlerts(
  onData: (alerts: AdminAlert[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'admin_alerts';
  const q = query(
    collection(db, path),
    where('isRead', 'in', [true, false]),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(sortByCreatedDesc(snap.docs.map((d) => mapAlertDoc(d.id, d.data()))));
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function updateOrderStatusAndNotes(
  orderId: string,
  status: OrderStatus,
  adminNotes: string
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      adminNotes: adminNotes.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAlertRead(alertId: string, isRead = true): Promise<void> {
  const path = `admin_alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'admin_alerts', alertId), { isRead });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllAlertsRead(alertIds: string[]): Promise<void> {
  if (!alertIds.length) return;
  try {
    const batch = writeBatch(db);
    for (const id of alertIds.slice(0, 50)) {
      batch.update(doc(db, 'admin_alerts', id), { isRead: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'admin_alerts');
  }
}

export async function deleteOrderAndAlert(orderId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', orderId));
    batch.delete(doc(db, 'admin_alerts', orderId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
  }
}

export async function loadAdminSettings(): Promise<AdminSettings | null> {
  const path = 'settings/webhook_config';
  try {
    const snap = await getDoc(doc(db, 'settings', 'webhook_config'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      smsWebhookEnabled: Boolean(d.smsWebhookEnabled),
      webhookLabel: String(d.webhookLabel ?? ''),
      adminPhone: String(d.adminPhone ?? ''),
      adminWhatsApp: String(d.adminWhatsApp ?? ''),
      updatedBy: String(d.updatedBy ?? ''),
      updatedAt: toDate(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveAdminSettings(input: {
  smsWebhookEnabled: boolean;
  webhookLabel: string;
  adminPhone: string;
  adminWhatsApp: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin authentication required.');
  const path = 'settings/webhook_config';
  try {
    await setDoc(doc(db, 'settings', 'webhook_config'), {
      smsWebhookEnabled: input.smsWebhookEnabled,
      webhookLabel: input.webhookLabel.trim().slice(0, 80),
      adminPhone: input.adminPhone.trim().slice(0, 20),
      adminWhatsApp: input.adminWhatsApp.trim().slice(0, 20),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
