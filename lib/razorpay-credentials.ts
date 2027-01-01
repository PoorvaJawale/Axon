import crypto from "node:crypto";

/** Keep the previous signing secret during a planned credential overlap. */
export function razorpayApiCredentials() {
  const rotating = !!(
    process.env.RAZORPAY_API_KEY_ID || process.env.RAZORPAY_API_KEY_SECRET
  );
  return rotating
    ? { key: process.env.RAZORPAY_API_KEY_ID, secret: process.env.RAZORPAY_API_KEY_SECRET }
    : { key: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET };
}

export function verifyCheckoutSignature(payment: string, subscription: string, signature: string) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const secrets = new Set([
    process.env.RAZORPAY_KEY_SECRET,
    process.env.RAZORPAY_API_KEY_ID ? process.env.RAZORPAY_API_KEY_SECRET : undefined,
  ].filter((secret): secret is string => !!secret));
  let valid = false;
  for (const secret of secrets) {
    const expected = crypto.createHmac("sha256", secret).update(`${payment}|${subscription}`).digest();
    valid = crypto.timingSafeEqual(expected, Buffer.from(signature, "hex")) || valid;
  }
  return valid;
}
