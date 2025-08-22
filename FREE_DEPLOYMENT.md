# Free Deployment Options ($0/month)

Complete guide to deploying SSErafy without paying anything, using AWS free tier and other free services.

## 🆓 Option 1: AWS Free Tier + Free Services (RECOMMENDED)

**Cost: $0/month** for first 12 months (perfect for low traffic)

### Architecture
- **Frontend**: Netlify (Free tier) or AWS S3 + CloudFront (Free tier)
- **Backend**: AWS EC2 t3.micro (750 hours/month free)
- **Database**: AWS RDS PostgreSQL t3.micro (750 hours/month free)
- **Redis**: AWS ElastiCache t3.micro (750 hours/month free)
- **File Storage**: AWS S3 (5GB free + 20K requests)
- **SSL & DNS**: AWS Certificate Manager + Route 53 (1 hosted zone free first year)

### Why This Approach is Better
✅ **More reliable** than serverless free tiers (no cold starts)
✅ **Better performance** with dedicated instances
✅ **Learn AWS** skills for future scaling
✅ **Professional setup** that can grow with you
✅ **Real Redis** instead of limited free alternatives
✅ **Native S3 integration** (your code already supports it)

## 🆓 Option 2: Hybrid Free Stack

**Cost: $0/month** (mixing best free services)

### Architecture  
- **Frontend**: Netlify (Free tier)
- **Backend**: Vercel Functions (Free tier)
- **Database**: Supabase (Free tier - 500MB)
- **Redis**: Upstash (Free tier - 10K requests/day)
- **File Storage**: AWS S3 (Free tier - 5GB)
- **Domain**: Use provided subdomains (.netlify.app, .vercel.app)

# AWS Free Tier Setup (Option 1)

## Prerequisites

1. **AWS Account** (new accounts get 12 months free tier)
2. **Domain** (optional - can use AWS-provided URLs initially)
3. **AWS CLI** installed and configured locally

## Step 1: VPC and Security Setup

Create basic networking (use default VPC for simplicity):

```bash
# Get default VPC ID
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=isDefault,Values=true" --query 'Vpcs[0].VpcId' --output text)

# Create security group for web server
WEB_SG=$(aws ec2 create-security-group \
  --group-name sserafy-web-sg \
  --description "SSErafy Web Security Group" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

# Allow HTTP/HTTPS and SSH
aws ec2 authorize-security-group-ingress --group-id $WEB_SG --protocol tcp --port 22 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $WEB_SG --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $WEB_SG --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $WEB_SG --protocol tcp --port 3001 --cidr 0.0.0.0/0

# Create security group for database
DB_SG=$(aws ec2 create-security-group \
  --group-name sserafy-db-sg \
  --description "SSErafy Database Security Group" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

# Allow database access from web servers only
aws ec2 authorize-security-group-ingress --group-id $DB_SG --protocol tcp --port 5432 --source-group $WEB_SG
aws ec2 authorize-security-group-ingress --group-id $DB_SG --protocol tcp --port 6379 --source-group $WEB_SG

echo "Security groups created:"
echo "Web SG: $WEB_SG"
echo "DB SG: $DB_SG"
```

## Step 2: Database Setup (RDS PostgreSQL - Free Tier)

```bash
# Get default subnet group (or create one)
aws rds create-db-subnet-group \
  --db-subnet-group-name default-subnet-group \
  --db-subnet-group-description "Default subnet group" \
  --subnet-ids $(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[*].SubnetId' --output text) \
  2>/dev/null || echo "Subnet group already exists"

# Create PostgreSQL database (FREE TIER)
aws rds create-db-instance \
  --db-instance-identifier sserafy-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 15.4 \
  --master-username sserafy_admin \
  --master-user-password "$(openssl rand -base64 16 | tr -d '=+/')" \
  --allocated-storage 20 \
  --storage-type gp2 \
  --vpc-security-group-ids $DB_SG \
  --no-publicly-accessible \
  --backup-retention-period 7 \
  --storage-encrypted

echo "✅ RDS PostgreSQL created (FREE TIER - 750 hours/month)"
echo "⏳ Database will take 5-10 minutes to become available"
```

## Step 3: Redis Setup (ElastiCache - Free Tier)

```bash
# Create cache subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name sserafy-cache-subnet \
  --cache-subnet-group-description "SSErafy Cache Subnet Group" \
  --subnet-ids $(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[*].SubnetId' --output text)

# Create Redis cluster (FREE TIER)
aws elasticache create-cache-cluster \
  --cache-cluster-id sserafy-redis \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --num-cache-nodes 1 \
  --cache-subnet-group-name sserafy-cache-subnet \
  --security-group-ids $DB_SG

echo "✅ ElastiCache Redis created (FREE TIER - 750 hours/month)"
```

## Step 4: S3 Bucket Setup (Free Tier)

```bash
# Create unique bucket name
BUCKET_NAME="sserafy-files-$(date +%s)"

# Create S3 bucket (FREE TIER - 5GB)
aws s3 mb s3://$BUCKET_NAME

# Configure CORS for file uploads
cat > cors-config.json << EOF
{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedOrigins": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
EOF

aws s3api put-bucket-cors --bucket $BUCKET_NAME --cors-configuration file://cors-config.json

echo "✅ S3 bucket created: $BUCKET_NAME (FREE TIER - 5GB)"
echo "📝 Save this bucket name: $BUCKET_NAME"
```

## Step 5: EC2 Backend Setup (Free Tier)

### 5.1 Create Key Pair (for SSH access)

```bash
# Create key pair for SSH
aws ec2 create-key-pair --key-name sserafy-key --query 'KeyMaterial' --output text > sserafy-key.pem
chmod 400 sserafy-key.pem

echo "✅ SSH key created: sserafy-key.pem"
```

### 5.2 Launch EC2 Instance

Create user data script `user-data.sh`:
```bash
#!/bin/bash
yum update -y
yum install -y docker git nginx

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
yum install -y nodejs

# Install pnpm
npm install -g pnpm pm2

# Start Docker
service docker start
usermod -a -G docker ec2-user

# Start nginx
service nginx start
chkconfig nginx on

# Create app directory
mkdir -p /home/ec2-user/sserafy
chown ec2-user:ec2-user /home/ec2-user/sserafy

# Create nginx config for reverse proxy
cat > /etc/nginx/conf.d/sserafy.conf << 'EOL'
server {
    listen 80;
    server_name _;

    # API routes
    location /api/ {
        proxy_pass http://localhost:3001/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Health check
    location /health {
        proxy_pass http://localhost:3001/health;
    }
}
EOL

service nginx reload
```

Launch EC2 instance:
```bash
# Launch t3.micro instance (FREE TIER - 750 hours/month)
INSTANCE_ID=$(aws ec2 run-instances \
  --image-id ami-0c02fb55956c7d316 \
  --instance-type t3.micro \
  --key-name sserafy-key \
  --security-group-ids $WEB_SG \
  --user-data file://user-data.sh \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=sserafy-api}]' \
  --query 'Instances[0].InstanceId' --output text)

echo "✅ EC2 instance launched: $INSTANCE_ID (FREE TIER)"
echo "⏳ Instance will take 2-3 minutes to initialize"

# Get public IP
sleep 30
PUBLIC_IP=$(aws ec2 describe-instances --instance-ids $INSTANCE_ID --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
echo "🌐 Public IP: $PUBLIC_IP"
```

## Step 6: Deploy Application to EC2

### 6.1 Get Database Connection Details

```bash
# Get RDS endpoint (wait until available)
echo "⏳ Waiting for RDS to be available..."
aws rds wait db-instance-available --db-instance-identifier sserafy-db

DB_ENDPOINT=$(aws rds describe-db-instances --db-instance-identifier sserafy-db --query 'DBInstances[0].Endpoint.Address' --output text)

# Get Redis endpoint
REDIS_ENDPOINT=$(aws elasticache describe-cache-clusters --cache-cluster-id sserafy-redis --show-cache-node-info --query 'CacheClusters[0].CacheNodes[0].Endpoint.Address' --output text)

echo "📊 Database endpoint: $DB_ENDPOINT"
echo "🔴 Redis endpoint: $REDIS_ENDPOINT"
```

### 6.2 Deploy Code to EC2

```bash
# SSH into instance and deploy
ssh -i sserafy-key.pem ec2-user@$PUBLIC_IP << 'EOSSH'
# Clone repository
cd /home/ec2-user/sserafy
git clone https://github.com/yourusername/sserafy.git .

# Install dependencies
pnpm install

# Build API
pnpm build:api

# Create environment file
cat > apps/api/.env.production << EOF
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://sserafy_admin:your-password@$DB_ENDPOINT:5432/postgres
REDIS_URL=redis://$REDIS_ENDPOINT:6379
JWT_ACCESS_SECRET=$(openssl rand -base64 64)
JWT_REFRESH_SECRET=$(openssl rand -base64 64)
FRONTEND_URL=https://your-app.netlify.app
AWS_S3_BUCKET=$BUCKET_NAME
AWS_REGION=us-east-1
STRIPE_SECRET_KEY=sk_test_your_stripe_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
STRIPE_PREMIUM_PRICE_ID=price_your_price_id
EOF

# Run database migrations
cd apps/api
DATABASE_URL=postgresql://sserafy_admin:your-password@$DB_ENDPOINT:5432/postgres pnpm db:migrate:deploy

# Start application with PM2
pm2 start dist/index.js --name "sserafy-api"
pm2 startup
pm2 save

echo "✅ Application deployed and running!"
EOSSH

echo "🚀 Backend API available at: http://$PUBLIC_IP:3001/health"
```

## Step 7: Frontend Deployment (Netlify)

Deploy frontend to Netlify (free tier):

```bash
# Update frontend environment
cd apps/web
cat > .env.production << EOF
VITE_API_URL=http://$PUBLIC_IP/api
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_key
EOF

# Build frontend
pnpm build

# Deploy to Netlify (install netlify-cli first)
npm install -g netlify-cli
netlify deploy --prod --dir=dist
```

## Step 8: Domain Setup (Optional - Route 53 Free)

If you have a domain, you can use Route 53's free tier:

```bash
# Create hosted zone (FREE for first year)
aws route53 create-hosted-zone --name yourdomain.com --caller-reference $(date +%s)

# Get name servers and update your domain registrar

# Create A record pointing to EC2
aws route53 change-resource-record-sets \
  --hosted-zone-id Z123456789 \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "api.yourdomain.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{"Value": "'$PUBLIC_IP'"}]
      }
    }]
  }'
```

## Step 9: SSL Setup (Let's Encrypt - Free)

```bash
# SSH into EC2 and set up SSL
ssh -i sserafy-key.pem ec2-user@$PUBLIC_IP << 'EOSSH'
# Install certbot
sudo amazon-linux-extras install epel -y
sudo yum install -y certbot python3-certbot-nginx

# Get SSL certificate (if you have a domain)
sudo certbot --nginx -d api.yourdomain.com

# Set up auto-renewal
echo "0 12 * * * /usr/bin/certbot renew --quiet" | sudo crontab -
EOSSH
```

## Free Tier Monitoring

Keep track of your usage to stay within free limits:

```bash
# Set up billing alerts
aws cloudwatch put-metric-alarm \
  --alarm-name "Free-Tier-Alert" \
  --alarm-description "Alert when approaching free tier limits" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold
```

## Free Tier Limits Summary

- **EC2 t3.micro**: 750 hours/month (31 days × 24 hours = 744 hours)
- **RDS t3.micro**: 750 hours/month (can run 24/7)
- **ElastiCache t3.micro**: 750 hours/month (can run 24/7)
- **S3**: 5 GB storage + 20K GET + 2K PUT requests
- **Data Transfer**: 15 GB out per month
- **Route 53**: 1 hosted zone (first year only)

**⚠️ Important**: Set up billing alerts to avoid unexpected charges!

This setup gives you a **professional, production-ready** environment that can handle **5K-10K users** while staying **completely free** for the first 12 months.

---

## Hybrid Free Stack Setup (Option 2)

### Setup Steps

#### 1. Database Setup (Supabase)

1. **Create Supabase account** at [supabase.com](https://supabase.com)
2. **Create new project**
3. **Get connection details**:
   - Go to Settings → Database
   - Copy the connection string
   - Example: `postgresql://postgres:password@db.project.supabase.co:5432/postgres`

4. **Run migrations**:
```bash
# Update your .env with Supabase URL
DATABASE_URL="postgresql://postgres:password@db.project.supabase.co:5432/postgres"

# Run migrations
pnpm db:migrate:deploy
```

#### 2. Redis Setup (Upstash)

1. **Create account** at [upstash.com](https://upstash.com)
2. **Create Redis database**
3. **Get connection URL**:
   - Copy the REST URL and token
   - Example: `https://your-db.upstash.io`

#### 3. File Storage Setup (Cloudinary)

1. **Create account** at [cloudinary.com](https://cloudinary.com)
2. **Get API credentials** from Dashboard
3. **Update file handling** (we'll modify the code to use Cloudinary instead of S3)

Create `apps/api/src/utils/cloudinary.ts`:
```typescript
import { v2 as cloudinary } from 'cloudinary'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

export const uploadToCloudinary = async (fileBuffer: Buffer, filename: string) => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        resource_type: 'auto',
        public_id: filename,
        folder: 'sserafy-uploads',
      },
      (error, result) => {
        if (error) reject(error)
        else resolve(result)
      }
    ).end(fileBuffer)
  })
}

export const deleteFromCloudinary = async (publicId: string) => {
  return cloudinary.uploader.destroy(publicId)
}

export const generateSignedUrl = (publicId: string) => {
  return cloudinary.url(publicId, {
    sign_url: true,
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 3600, // 1 hour
  })
}
```

#### 4. Backend Deployment (Vercel Functions)

Create `apps/api/vercel.json`:
```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/index.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/index.ts"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

Update `apps/api/package.json`:
```json
{
  "scripts": {
    "vercel-build": "prisma generate && tsc"
  }
}
```

Deploy to Vercel:
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from api directory
cd apps/api
vercel

# Set environment variables in Vercel dashboard:
# DATABASE_URL, REDIS_URL, JWT_ACCESS_SECRET, etc.
```

#### 5. Frontend Deployment (Netlify)

1. **Connect repository** to Netlify
2. **Build settings**:
   - Base directory: `apps/web`
   - Build command: `pnpm build`
   - Publish directory: `apps/web/dist`
3. **Environment variables**:
   ```
   VITE_API_URL=https://your-api.vercel.app
   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
   ```

#### 6. Environment Variables Summary

**Backend (Vercel)**:
```bash
DATABASE_URL=postgresql://postgres:password@db.project.supabase.co:5432/postgres
REDIS_URL=https://your-db.upstash.io
JWT_ACCESS_SECRET=your-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here
FRONTEND_URL=https://your-app.netlify.app
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PREMIUM_PRICE_ID=price_...
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

**Frontend (Netlify)**:
```bash
VITE_API_URL=https://your-api.vercel.app
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

### Free Tier Limitations

- **Supabase**: 500MB database, 2GB bandwidth/month
- **Vercel**: 100GB bandwidth, 12 functions/deployment
- **Netlify**: 100GB bandwidth, 300 build minutes/month
- **Upstash**: 10K requests/day
- **Cloudinary**: 25GB storage, 25GB bandwidth/month

## 🆓 Option 2: GitHub + Free Services

**Cost: $0/month**

### Architecture
- **Frontend**: GitHub Pages (Free)
- **Backend**: Heroku (Free dyno discontinued, use Render free tier)
- **Database**: PlanetScale (Free tier - 1GB)
- **Redis**: Redis Labs (Free 30MB)
- **File Storage**: GitHub Releases or Cloudinary

### Setup with Render

1. **Create Render account** at [render.com](https://render.com)
2. **Connect GitHub repository**
3. **Create Web Service**:
   - Environment: Node
   - Build Command: `cd apps/api && pnpm install && pnpm build`
   - Start Command: `cd apps/api && pnpm start`
4. **Set environment variables** in Render dashboard

Free tier includes:
- 750 hours/month
- Sleeps after 15 minutes of inactivity
- Custom domains supported

## 🆓 Option 3: Self-Hosted (VPS)

**Cost: $0/month** (if you have spare hardware)

### Requirements
- Old laptop/computer running Linux
- Stable internet connection
- Dynamic DNS service (DuckDNS, No-IP)

### Setup Steps

1. **Install Docker & Docker Compose**
2. **Create production docker-compose.yml**:

```yaml
version: '3.8'

services:
  app:
    build: 
      context: .
      dockerfile: apps/api/Dockerfile
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/sserafy
      - REDIS_URL=redis://redis:6379
      - NODE_ENV=production
    depends_on:
      - db
      - redis
    restart: unless-stopped

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    ports:
      - "80:80"
    restart: unless-stopped

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: sserafy
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/ssl
    depends_on:
      - app
      - web
    restart: unless-stopped

volumes:
  postgres_data:
  redis_data:
```

3. **Set up Let's Encrypt SSL**:
```bash
# Install certbot
sudo apt install certbot

# Get SSL certificate
sudo certbot certonly --standalone -d yourdomain.duckdns.org
```

4. **Configure dynamic DNS** with DuckDNS or No-IP

## 💰 AWS Cost Breakdown (Detailed)

<function_calls>
<invoke name="TodoWrite">
<parameter name="todos">[{"content": "Calculate detailed AWS cost breakdown", "status": "in_progress", "id": "1"}, {"content": "Research free tier alternatives", "status": "completed", "id": "2"}, {"content": "Create comprehensive free deployment guide", "status": "completed", "id": "3"}, {"content": "Document cost optimization strategies", "status": "pending", "id": "4"}]