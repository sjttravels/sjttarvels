const getCustomerApiBase = () =>
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : '');

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean((window as any).Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      setTimeout(() => resolve(Boolean((window as any).Razorpay)), 2500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean((window as any).Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface BookingRazorpayParams {
  bookingCode: string;
  bookingId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  pickup: string;
  destination: string;
  paymentMode: 'PART_PAY' | 'FULL_PAY';
  payableRupees: number;
}

export interface BookingRazorpayResult {
  verified: boolean;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  booking: any;
}

export async function payBookingWithRazorpay(params: BookingRazorpayParams): Promise<BookingRazorpayResult> {
  const apiBase = getCustomerApiBase();
  const amountRupees = Math.max(1, Math.round(Number(params.payableRupees) || 0));
  const amountPaise = amountRupees * 100;

  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !(window as any).Razorpay) {
    throw new Error('Could not load Razorpay Checkout. Check your internet connection and retry.');
  }

  const receipt = `sjt_cab_${String(params.bookingCode || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 40);
  const orderRes = await fetch(`${apiBase}/api/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      purpose: 'BOOKING_PAYMENT',
      booking_code: params.bookingCode,
      notes: {
        purpose: 'BOOKING_PAYMENT',
        booking_code: params.bookingCode,
        payment_mode: params.paymentMode,
        customer_phone: params.customerPhone
      }
    })
  });

  const orderData = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok || !orderData?.order_id) {
    throw new Error(orderData?.error || 'Failed to initialize Razorpay booking order.');
  }

  const checkoutKey = import.meta.env.VITE_RAZORPAY_KEY_ID || orderData.key_id;
  if (!checkoutKey) {
    throw new Error('Razorpay Key ID is not configured.');
  }

  const cleanPhone = String(params.customerPhone || '').replace(/\D/g, '').slice(-10);

  return new Promise<BookingRazorpayResult>((resolve, reject) => {
    let settled = false;
    const rejectWithFlag = (msg: string, cancelled = false) => {
      if (settled) return;
      settled = true;
      const err: any = new Error(msg);
      err.cancelled = cancelled;
      reject(err);
    };

    const options = {
      key: checkoutKey,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'SJT Tours & Travels Pvt. Ltd.',
      description: `Cab Booking #${params.bookingCode} (${params.paymentMode === 'FULL_PAY' ? 'Full Pay 100%' : 'Part Pay 25%'})`,
      order_id: orderData.order_id,
      prefill: {
        name: params.customerName || '',
        email: params.customerEmail || '',
        contact: cleanPhone
      },
      notes: {
        booking_code: params.bookingCode,
        payment_mode: params.paymentMode,
        route: `${params.pickup} -> ${params.destination}`.slice(0, 120)
      },
      theme: {
        color: '#0284C7'
      },
      handler: async (resp: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verifyRes = await fetch(`${apiBase}/api/verify-payment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
              purpose: 'BOOKING_PAYMENT',
              booking_code: params.bookingCode,
              booking_id: params.bookingId,
              payment_mode: params.paymentMode,
              amount_rupees: amountRupees
            })
          });
          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData?.verified) {
            rejectWithFlag(verifyData?.error || 'Razorpay signature verification failed.', false);
            return;
          }
          if (settled) return;
          settled = true;
          resolve({
            verified: true,
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            booking: verifyData.booking || null
          });
        } catch (err: any) {
          rejectWithFlag(err?.message || 'Network error while verifying payment.', false);
        }
      },
      modal: {
        ondismiss: () => {
          rejectWithFlag('Payment modal closed before completion.', true);
        }
      }
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.on('payment.failed', (failure: any) => {
      rejectWithFlag(failure?.error?.description || 'Razorpay payment failed.', true);
    });
    rzp.open();
  });
}
