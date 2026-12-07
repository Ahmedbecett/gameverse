/* PayPal webhook receiver.
   1. Signature verified server-side through PayPal's verify-webhook-signature API.
   2. Events are deduplicated by PayPal event_id (unique column).
   3. Fulfilment re-checks the order with the Orders API — webhook payload is a trigger, never proof. */
import { NextResponse } from 'next/server';
import { one, exec } from '@/lib/db';
import { settleOrder } from '@/lib/store';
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
        // PayPal's related order ID is not our database UUID.
        const paypalOrderId = event.event_type === 'CHECKOUT.ORDER.APPROVED'
          ? event.resource?.id : event.resource?.supplementary_data?.related_ids?.order_id;
        const orderId = await orderIdByPaypalId(paypalOrderId ?? '');
        if (!orderId) throw new Error('paypal-order-not-found');
        const result = await settleOrder(orderId);
        if (!result.fulfilled && result.status !== 'refunded') throw new Error('payment-not-yet-fulfilled');
        break;
      }
      case 'PAYMENT.CAPTURE.REFUNDED':
      case 'PAYMENT.CAPTURE.REVERSED': {
        // Never issue a new refund in response to a refund notification. The
        // original capture, amount and full/partial status require reconciliation.
        // Leave the event unprocessed and return 500 for retry/manual review.
        throw new Error('refund-reconciliation-required');
      }
      case 'BILLING.SUBSCRIPTION.ACTIVATED':
      case 'BILLING.SUBSCRIPTION.UPDATED':
      case 'BILLING.SUBSCRIPTION.SUSPENDED':
      case 'BILLING.SUBSCRIPTION.CANCELLED':
      case 'BILLING.SUBSCRIPTION.EXPIRED':
      case 'PAYMENT.SALE.COMPLETED': {
        const subId = event.event_type === 'PAYMENT.SALE.COMPLETED' ? event.resource?.billing_agreement_id : event.resource?.id;
        if (subId) {
          const { syncSubscriptionFromPaypal } = await import('@/lib/membership');
          await syncSubscriptionFromPaypal(subId);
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
