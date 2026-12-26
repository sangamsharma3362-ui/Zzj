import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Basic in-memory rate limiter for the public alert webhook trigger
const alertRateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = alertRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    alertRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Lightweight health & webhook capability check (no secret values exposed)
  app.get('/api/webhook/status', (_req, res) => {
    const rawWebhook = (process.env.SMS_WEBHOOK_URL || '').trim();
    const configured = Boolean(rawWebhook && isSafeHttpsUrl(rawWebhook));
    res.json({
      configured,
      provider: configured ? 'Custom HTTPS SMS / WhatsApp Webhook' : 'Not configured (In-App Admin Alerts Active)',
    });
  });

  // Server-side SMS / WhatsApp alert webhook hook (SSRF-safe: only dispatches to env SMS_WEBHOOK_URL)
  app.post('/api/webhook/utr-alert', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ ok: false, status: 'rate_limited', message: 'Too many requests. Please wait a minute.' });
      return;
    }

    const { orderId, buyerName, contact, contactChannel, channelName, amountInr, utrNumber, timestamp } = req.body ?? {};

    if (
      typeof orderId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(orderId) ||
      typeof buyerName !== 'string' || buyerName.trim().length < 2 || buyerName.trim().length > 80 ||
      typeof contact !== 'string' || contact.trim().length < 5 || contact.trim().length > 60 ||
      typeof channelName !== 'string' || channelName.trim().length < 3 || channelName.trim().length > 80 ||
      typeof amountInr !== 'number' || !Number.isInteger(amountInr) || amountInr < 200 || amountInr > 500000 ||
      typeof utrNumber !== 'string' || !/^[0-9]{12}$/.test(utrNumber)
    ) {
      res.status(400).json({ ok: false, status: 'invalid_payload', message: 'Invalid alert payload.' });
      return;
    }

    const safeMessage = [
      `CreatorHaat UTR Alert`,
      `Order: ${orderId}`,
      `Buyer: ${buyerName.trim()} (${String(contactChannel || 'WhatsApp')}: ${contact.trim()})`,
      `Channel: ${channelName.trim()}`,
      `Amount: Rs.${amountInr.toLocaleString('en-IN')}`,
      `UTR: ${utrNumber}`,
      `Time: ${typeof timestamp === 'string' ? timestamp : new Date().toISOString()}`,
    ].join(' | ');

    console.info(`[UTR ALERT LOG] ${safeMessage}`);

    const webhookUrl = (process.env.SMS_WEBHOOK_URL || '').trim();
    if (!webhookUrl || !isSafeHttpsUrl(webhookUrl)) {
      res.json({
        ok: true,
        webhookStatus: 'SMS API Pending Config',
        message: 'Alert logged in Admin Panel. Set SMS_WEBHOOK_URL secret to enable real SMS/WhatsApp forwarding.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (process.env.SMS_WEBHOOK_SECRET) {
        headers['X-CreatorHaat-Secret'] = process.env.SMS_WEBHOOK_SECRET;
      }

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          event: 'utr_submitted',
          orderId,
          buyerName: buyerName.trim(),
          contact: contact.trim(),
          contactChannel: String(contactChannel || 'WhatsApp'),
          channelName: channelName.trim(),
          amountInr,
          utrNumber,
          payeeUpiId: '9416087331@thecardco',
          message: safeMessage,
          timestamp: typeof timestamp === 'string' ? timestamp : new Date().toISOString(),
        }),
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.json({
          ok: true,
          webhookStatus: 'Logged in Admin Panel',
          message: `Webhook returned HTTP ${response.status}; alert safely stored in Admin Panel.`,
        });
        return;
      }

      res.json({
        ok: true,
        webhookStatus: 'Webhook Triggered',
        message: 'External SMS/WhatsApp alert webhook dispatched.',
      });
    } catch {
      res.json({
        ok: true,
        webhookStatus: 'Logged in Admin Panel',
        message: 'External webhook unreachable; alert safely stored in Admin Panel.',
      });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`CreatorHaat server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CreatorHaat server:', err);
  process.exit(1);
});
