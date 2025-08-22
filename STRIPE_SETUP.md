# Stripe Setup Guide

This guide walks you through setting up Stripe for your deployed SSErafy application.

## Prerequisites

- Deployed SSErafy application (frontend and backend)
- Stripe account (create at [stripe.com](https://stripe.com))
- Access to your deployment platform (Railway, AWS, etc.)

## Step 1: Create Stripe Account & Get API Keys

### 1.1 Sign up for Stripe
1. Go to [stripe.com](https://stripe.com) and create an account
2. Complete business verification (required for live payments)
3. Go to **Developers** → **API keys**

### 1.2 Get Your API Keys
```
# For Testing (use these first)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...

# For Production (switch to these after testing)  
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
```

## Step 2: Create Your Premium Product

### 2.1 Create Product in Stripe Dashboard
1. Go to **Products** in Stripe Dashboard
2. Click **Add product**
3. Fill in details:
   - **Name**: SSErafy Premium
   - **Description**: Access to tab library, real-time feedback, and advanced features
   - **Image**: Upload a logo/icon (optional)

### 2.2 Add Pricing
1. Under your product, click **Add price**
2. Set up pricing:
   - **Price**: $9.99 USD
   - **Billing period**: Monthly
   - **Usage type**: Licensed (standard subscription)
3. Click **Save price**
4. **Copy the Price ID** (starts with `price_`) - you'll need this!

Example Price ID: `price_1OjL8pHh4cFPsecret123456`

## Step 3: Configure Environment Variables

### For Railway Deployment

1. Go to your Railway project dashboard
2. Click on your backend service
3. Go to **Variables** tab
4. Add/update these variables:

```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
STRIPE_PREMIUM_PRICE_ID=price_your_price_id_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here  # Will add this in Step 4
```

### For Vercel Frontend

1. Go to your Vercel project dashboard
2. Go to **Settings** → **Environment Variables**
3. Add:

```bash
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
```

### For AWS Deployment

Update your Parameter Store values:

```bash
# Backend environment variables
aws ssm put-parameter \
  --name "/sserafy/prod/stripe-secret-key" \
  --value "sk_test_your_secret_key_here" \
  --type "SecureString" \
  --overwrite

aws ssm put-parameter \
  --name "/sserafy/prod/stripe-premium-price-id" \
  --value "price_your_price_id_here" \
  --type "SecureString" \
  --overwrite

# Update your CloudFront distribution or S3 deployment with:
# VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
```

## Step 4: Set Up Webhooks

### 4.1 Create Webhook Endpoint

1. In Stripe Dashboard, go to **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Set the endpoint URL:
   - Railway: `https://your-app-name.railway.app/billing/webhook`
   - AWS: `https://api.yourdomain.com/billing/webhook` 
   - Other: `https://your-backend-url/billing/webhook`

### 4.2 Select Events
Choose these events (these are the ones your app handles):
- ✅ `checkout.session.completed`
- ✅ `invoice.payment_succeeded` 
- ✅ `customer.subscription.updated`
- ✅ `customer.subscription.deleted`

### 4.3 Get Webhook Secret
1. Click **Add endpoint** to create it
2. Click on your newly created webhook
3. Click **Reveal signing secret**
4. Copy the webhook signing secret (starts with `whsec_`)

### 4.4 Add Webhook Secret to Environment
Add the webhook secret to your backend environment:

```bash
# Railway
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here

# AWS Parameter Store
aws ssm put-parameter \
  --name "/sserafy/prod/stripe-webhook-secret" \
  --value "whsec_your_webhook_secret_here" \
  --type "SecureString" \
  --overwrite
```

## Step 5: Test Your Integration

### 5.1 Test with Test Mode

1. **Visit your deployed app**
2. **Register/login** to your account
3. **Go to billing page** (`/billing`)
4. **Click "Upgrade to Premium"**
5. **Use test card**: `4242 4242 4242 4242`
   - CVV: Any 3 digits
   - Expiry: Any future date
   - ZIP: Any ZIP code
6. **Complete checkout**
7. **Verify**: You should be redirected back and see "Premium" status

### 5.2 Check Webhook Delivery

1. In Stripe Dashboard, go to **Developers** → **Webhooks**
2. Click on your webhook endpoint
3. Check **Recent deliveries** - you should see successful webhook calls
4. If you see failures, check the error messages and your server logs

### 5.3 Test Premium Features

1. **Go to Library page** (`/library`) - should show content instead of upgrade prompt
2. **Go to Practice page** (`/practice`) - should show content instead of upgrade prompt
3. **Check billing page** - should show "Active" status and "Manage Subscription" button

## Step 6: Switch to Live Mode (Production)

⚠️ **Only do this after testing thoroughly!**

### 6.1 Activate Your Stripe Account
1. Complete Stripe account verification
2. Add bank account details
3. Switch to "Live mode" toggle in Stripe Dashboard

### 6.2 Update API Keys
1. Get your live API keys from **Developers** → **API keys**
2. Update environment variables:

```bash
# Backend
STRIPE_SECRET_KEY=sk_live_your_live_secret_key
STRIPE_PREMIUM_PRICE_ID=price_your_live_price_id  # Create new price in live mode

# Frontend  
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_your_live_publishable_key
```

### 6.3 Create Live Webhook
1. Create a new webhook endpoint in live mode
2. Use the same URL and events as test mode
3. Update webhook secret in environment variables

### 6.4 Create Live Product & Price
1. In live mode, create your product and pricing again
2. Update `STRIPE_PREMIUM_PRICE_ID` with the live price ID

## Step 7: Monitor & Maintain

### 7.1 Monitor Payments
- Check **Payments** in Stripe Dashboard regularly
- Set up email notifications for failed payments
- Monitor **Disputes** for any issues

### 7.2 Handle Failed Payments
Your webhook handlers already manage most cases, but monitor:
- `invoice.payment_failed` events
- `customer.subscription.past_due` status
- Send email reminders to users (implement separately)

### 7.3 Customer Support
- Use Stripe Dashboard to refund payments if needed
- Handle subscription cancellations through the customer portal
- Monitor customer feedback about billing issues

## Troubleshooting

### Common Issues

**Webhook not receiving events:**
- Verify webhook URL is correct and publicly accessible
- Check webhook signing secret matches environment variable
- Look at webhook delivery logs in Stripe Dashboard

**Checkout not working:**
- Verify publishable key is correct and matches secret key
- Check browser console for JavaScript errors
- Ensure CORS is configured properly

**Subscription status not updating:**
- Check webhook delivery in Stripe Dashboard
- Look at your server logs for webhook processing errors
- Verify database connection and user updates

**Test cards not working:**
- Make sure you're in test mode
- Use official Stripe test cards: [stripe.com/docs/testing](https://stripe.com/docs/testing)

### Support

- **Stripe Documentation**: [stripe.com/docs](https://stripe.com/docs)
- **Stripe Support**: Available in Stripe Dashboard
- **Test Card Numbers**: [stripe.com/docs/testing#cards](https://stripe.com/docs/testing#cards)

## Security Checklist

- ✅ Use HTTPS for all endpoints
- ✅ Verify webhook signatures (already implemented)
- ✅ Store API keys as environment variables (never in code)
- ✅ Use different keys for test/live environments
- ✅ Monitor webhook delivery for suspicious activity
- ✅ Set up Stripe Radar for fraud prevention (automatic)

Your Stripe integration is now ready to accept payments! Start with test mode, verify everything works, then switch to live mode for real payments.