/* PayPal webhook receiver.
   1. Signature verified server-side through PayPal's verify-webhook-signature API.
   2. Events are deduplicated by PayPal event_id (unique column).
   3. Fulfilment re-checks the order with the Orders API — webhook payload is a trigger, never proof. */
import { NextResponse } from 'next/server';
import { one, exec } from '@/lib/db';
import { settleOrder, refundOrder } from '@/lib/store';
import { verifyWebhookSignature, paypalConfigured } from '@/lib/paypal';

export async function POST(req: Request) {
  if (!paypalConfigured()) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
  if (!process.env.PAYPAL_WEBHOOK_ID) return NextResponse.json({ error: 'webhook-id-not-configured' }, { status: 503 });
  const raw = await req.text();
  let ok = false;
  try { ok = await verifyWebhookSignature(req.headers, raw); } catch (e) { console.error('webhook verify error', e); }
  if (!ok) return NextResponse.json({ error: 'invalid-signature' }, { status: 401 });

  const event = JSON.parse(raw) as { id?: string; event_type?: string; resource?: any };
  if (!event.id || !event.event_type) return NextResponse.json({ error: 'bad-event' }, { status: 400 });

  const dup = await one(`SELECT id, processed_at FROM gameverse.payment_events WHERE event_id = $1`, [event.id]);
  if (dup?.processed_at) return NextResponse.json({ received: true, duplicate: true });
  if (!dup) {
    await exec(
      `INSERT INTO gameverse.payment_events (event_id, event_type, resource_id, raw) VALUES ($1, $2, $3, $4) ON CONFLICT (event_id) DO NOTHING`,
      [event.id, event.event_type, event.resource?.id ?? null, raw]);
  }

  try {
    switch (event.event_type) {
      case 'CHECKOUT.ORDER.APPROVED':
      case 'PAYMENT.CAPTURE.COMPLETED': {
        const referenceId = event.resource?.supplementary_data?.related_ids?.order_id
          ?? event.resource?.purchase_units?.[0]?.reference_id
          ?? (await orderIdByPaypalId(event.resource?.id ?? ''));
        if (referenceId) await settleOrder(referenceId).catch((e) => console.error('webhook settle', e));
        break;
      }
      case 'PAYMENT.CAPTURE.REFUNDED':
      case 'PAYMENT.CAPTURE.REVERSED': {
        const orderId = await orderIdByCapture(event.resource?.id ?? '');
        if (orderId) {
          const order = await one<{ status: string }>(`SELECT status FROM gameverse.orders WHERE id = $1`, [orderId]);
          if (order && order.status !== 'refunded') await refundOrder(orderId, 'paypal-webhook-refund').catch((e) => console.error('webhook refund', e));
        }
        break;
      }
      case 'BILLING.SUBSCRIPTION.ACTIVATED':
      case 'BILLING.SUBSCRIPTION.UPDATED':
      case 'BILLING.SUBSCRIPTION.SUSPENDED':
      case 'BILLING.SUBSCRIPTION.CANCELLED':
      case 'BILLING.SUBSCRIPTION.EXPIRED':
      case 'PAYMENT.SALE.COMPLETED': {
        const subId = event.resource?.id ?? event.resource?.billing_agreement_id ?? '';
        if (subId) {
          const { syncSubscriptionFromPaypal } = await import('@/lib/membership');
          await syncSubscriptionFromPaypal(subId).catch((e) => console.error('webhook subscription sync', e));
        }
        break;
      }
      default:
        break;
    }
    await exec(`UPDATE gameverse.payment_events SET processed_at = now() WHERE event_id = $1`, [event.id]);
  } catch (e) {
    console.error('webhook processing failed', e);
    return NextResponse.json({ error: 'processing-failed' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

async function orderIdByPaypalId(paypalOrderId: string): Promise<string | null> {
  if (!paypalOrderId) return null;
  const r = await one<{ id: string }>(`SELECT id FROM gameverse.orders WHERE paypal_order_id = $1`, [paypalOrderId]);
  return r?.id ?? null;
}

async function orderIdByCapture(captureId: string): Promise<string | null> {
  if (!captureId) return null;
  const r = await one<{ order_id: string }>(`SELECT order_id FROM gameverse.payments WHERE paypal_capture_id = $1`, [captureId]);
  return r?.order_id ?? null;
}
