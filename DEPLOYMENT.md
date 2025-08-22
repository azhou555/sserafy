# Deployment Guide

## Quick Start: Railway + Vercel (Recommended)

This setup costs **$5/month** and provides everything you need:

### 1. Backend Deployment (Railway)

1. **Create Railway Account**: Go to [railway.app](https://railway.app) and sign up
2. **Create New Project**: 
   - Click "New Project" → "Deploy from GitHub repo"
   - Connect your GitHub account and select this repository
3. **Add Database**:
   - In your Railway project, click "New" → "Database" → "PostgreSQL"
   - Railway will automatically provide a `DATABASE_URL`
4. **Add Redis**:
   - Click "New" → "Database" → "Redis"
   - Railway will automatically provide a `REDIS_URL`
5. **Configure Environment Variables**:
   ```bash
   # Required Variables
   DATABASE_URL=postgresql://... # Auto-provided by Railway
   REDIS_URL=redis://... # Auto-provided by Railway
   JWT_ACCESS_SECRET=your-super-secret-jwt-key
   JWT_REFRESH_SECRET=your-super-secret-refresh-key
   FRONTEND_URL=https://your-app.vercel.app
   
   # Stripe Configuration
   STRIPE_SECRET_KEY=sk_live_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   STRIPE_PREMIUM_PRICE_ID=price_...
   
   # AWS S3 (optional)
   AWS_ACCESS_KEY_ID=...
   AWS_SECRET_ACCESS_KEY=...
   AWS_REGION=us-east-1
   AWS_S3_BUCKET=your-bucket-name
   
   # Google OAuth (optional)
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```
6. **Deploy**: Railway will automatically deploy when you push to main branch

### 2. Frontend Deployment (Vercel)

1. **Create Vercel Account**: Go to [vercel.com](https://vercel.com) and sign up
2. **Import Project**:
   - Click "New Project" → Import from GitHub
   - Select this repository
   - **Root Directory**: Leave as default (Vercel will detect the config)
3. **Configure Environment Variables**:
   ```bash
   VITE_API_BASE_URL=https://your-railway-app.railway.app
   VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
   ```
4. **Deploy**: Vercel will automatically build and deploy

### 3. Configure Stripe Webhooks

1. In your Stripe Dashboard, go to **Developers** → **Webhooks**
2. Add endpoint: `https://your-railway-app.railway.app/billing/webhook`
3. Select events: `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`
4. Copy the webhook signing secret and add it to Railway as `STRIPE_WEBHOOK_SECRET`

## Alternative Deployment Options

### Option 2: Netlify + Railway

**Frontend (Netlify)**:
1. Connect repository to Netlify
2. Build settings:
   - Build command: `pnpm build`
   - Publish directory: `apps/web/dist`
3. Environment variables: Same as Vercel above

**Backend**: Same Railway setup as above

### Option 3: Full Railway

Deploy both frontend and backend on Railway:

1. **Frontend Service**:
   - Add another service in Railway
   - Configure build command: `cd apps/web && pnpm build`
   - Configure start command: `cd apps/web && pnpm preview`

### Option 4: Vercel + Supabase (Free Tier)

**Database (Supabase)**:
1. Create project at [supabase.com](https://supabase.com)
2. Get connection string from Settings → Database
3. Update `DATABASE_URL` in your environment

**Backend**: Deploy to Vercel Functions
**Frontend**: Deploy to Vercel (same as above)

## Database Migration

### Automatic Migration (Recommended)
Railway and other platforms will automatically run migrations using the `postbuild` script.

### Manual Migration
If you need to run migrations manually:

```bash
# Development
pnpm db:migrate

# Production  
pnpm db:migrate:deploy
```

## Environment Variables Checklist

### Required for Basic Functionality
- [ ] `DATABASE_URL` - PostgreSQL connection string
- [ ] `JWT_ACCESS_SECRET` - JWT signing secret  
- [ ] `JWT_REFRESH_SECRET` - JWT refresh token secret
- [ ] `FRONTEND_URL` - Your frontend domain

### Required for Stripe
- [ ] `STRIPE_SECRET_KEY` - Stripe secret key
- [ ] `STRIPE_WEBHOOK_SECRET` - Stripe webhook signing secret  
- [ ] `STRIPE_PREMIUM_PRICE_ID` - Stripe price ID for premium plan

### Optional Features
- [ ] `REDIS_URL` - Redis connection (for caching)
- [ ] `GOOGLE_CLIENT_ID` - Google OAuth
- [ ] `GOOGLE_CLIENT_SECRET` - Google OAuth
- [ ] `AWS_ACCESS_KEY_ID` - S3 file uploads
- [ ] `AWS_SECRET_ACCESS_KEY` - S3 file uploads
- [ ] `AWS_S3_BUCKET` - S3 bucket name

## Post-Deployment Steps

1. **Test Health Endpoints**:
   - Backend: `https://your-api.com/healthz`
   - Redis: `https://your-api.com/healthz/redis`

2. **Test Stripe Integration**:
   - Create a test subscription
   - Verify webhook delivery in Stripe Dashboard
   - Check that user subscription status updates in database

3. **Configure Domain (Optional)**:
   - Add custom domain in Vercel/Netlify
   - Update `FRONTEND_URL` environment variable
   - Update Stripe webhook endpoint URL

## Troubleshooting

### Common Issues

**Build Fails**: 
- Check that all dependencies are in `package.json`
- Verify environment variables are set
- Check build logs for specific errors

**Database Connection Fails**:
- Verify `DATABASE_URL` is correct
- Check that database service is running
- Run migrations: `pnpm db:migrate:deploy`

**Stripe Webhooks Not Working**:
- Verify webhook URL is correct
- Check webhook signing secret
- Test webhook delivery in Stripe Dashboard

**CORS Issues**:
- Verify `FRONTEND_URL` environment variable
- Check CORS configuration in `apps/api/src/index.ts`

### Health Check Endpoints

- `GET /healthz` - Overall health (includes database check)
- `GET /healthz/redis` - Redis connection health

## Costs

### Railway + Vercel
- Railway: $5/month (includes PostgreSQL + Redis)
- Vercel: Free tier (sufficient for most apps)
- **Total: $5/month**

### Netlify + Railway  
- Railway: $5/month (backend + database)
- Netlify: Free tier
- **Total: $5/month**

### Vercel + Supabase
- Vercel: Free tier
- Supabase: Free tier (500MB database)
- **Total: Free** (with limitations)

## Monitoring

### Built-in Monitoring
- Railway provides built-in metrics and logs
- Vercel provides performance insights
- Stripe Dashboard shows webhook delivery status

### Optional Monitoring
- Set up error tracking (Sentry)
- Database monitoring (built into Railway/Supabase)
- Uptime monitoring (UptimeRobot, etc.)

## Security Checklist

- [ ] Use strong JWT secrets (generated, not default)
- [ ] Use HTTPS for all endpoints
- [ ] Verify Stripe webhook signatures
- [ ] Set up CORS properly
- [ ] Use environment variables for all secrets
- [ ] Enable database connection limits
- [ ] Set up rate limiting (already configured)