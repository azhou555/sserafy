# AWS Cost Analysis & Free Tier Usage

Detailed breakdown of AWS costs and how to maximize free tier benefits.

## 🆓 AWS Free Tier (First 12 Months)

AWS provides substantial free tier benefits for new accounts:

### Free Tier Allowances

**EC2 (Elastic Compute Cloud)**:
- 750 hours/month of t2.micro or t3.micro instances
- Enough for 1 instance running 24/7

**RDS (Relational Database Service)**:
- 750 hours/month of db.t2.micro or db.t3.micro
- 20 GB SSD storage
- 20 GB backup storage

**ElastiCache**:
- 750 hours/month of cache.t2.micro or cache.t3.micro

**S3 (Simple Storage Service)**:
- 5 GB standard storage
- 20,000 GET requests
- 2,000 PUT requests

**CloudFront**:
- 50 GB data transfer out
- 2,000,000 HTTP/HTTPS requests

**Route 53**:
- 1 hosted zone (first year only)

**Application Load Balancer**:
- 750 hours/month (1 ALB running 24/7)

**Lambda**:
- 1 million requests/month
- 400,000 GB-seconds compute time

## 🎯 Free Tier Deployment Architecture

**Total Cost: $0/month for first 12 months** (within limits)

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Route 53      │    │   CloudFront     │    │      S3         │
│   (1 zone)      │───▶│  (50GB/month)    │───▶│  (5GB storage)  │
│   FREE          │    │   FREE           │    │   FREE          │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│     ALB         │    │    EC2 t3.micro  │    │  RDS t3.micro   │
│ (750h/month)    │───▶│  (750h/month)    │───▶│ (750h/month)    │
│   FREE          │    │   FREE           │    │   FREE          │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ ElastiCache      │
                       │ t3.micro         │
                       │ (750h/month)     │
                       │   FREE           │
                       └──────────────────┘
```

### Free Tier Deployment Steps

#### 1. Use EC2 Instead of ECS Fargate

Create `deploy-free-tier.sh`:
```bash
#!/bin/bash

# Launch EC2 instance (t3.micro - free tier)
aws ec2 run-instances \
  --image-id ami-0c02fb55956c7d316 \
  --instance-type t3.micro \
  --key-name your-key-pair \
  --security-group-ids sg-xxx \
  --subnet-id subnet-xxx \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=sserafy-api}]' \
  --user-data file://user-data.sh
```

Create `user-data.sh`:
```bash
#!/bin/bash
yum update -y
yum install -y docker git

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
yum install -y nodejs

# Install pnpm
npm install -g pnpm

# Start Docker
service docker start
usermod -a -G docker ec2-user

# Clone and setup app
cd /home/ec2-user
git clone https://github.com/yourusername/sserafy.git
cd sserafy

# Install dependencies and build
pnpm install
pnpm build:api

# Create systemd service
cat > /etc/systemd/system/sserafy.service << EOF
[Unit]
Description=SSErafy API
After=network.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/home/ec2-user/sserafy
ExecStart=/usr/bin/pnpm start
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

# Start service
systemctl enable sserafy
systemctl start sserafy
```

#### 2. Optimize for Free Tier

Update `apps/api/src/index.ts` to use SQLite for development:
```typescript
// For ultra-minimal setup, use SQLite instead of RDS
const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db'
```

## 💰 Post-Free Tier Cost Breakdown

**After 12 months or exceeding free tier limits:**

### Minimal Production Setup

**Monthly Costs:**

| Service | Instance/Type | Monthly Cost | Annual Cost |
|---------|---------------|--------------|-------------|
| **EC2** | t3.micro | $8.50 | $102 |
| **RDS** | db.t3.micro (20GB) | $13.50 | $162 |
| **ElastiCache** | cache.t3.micro | $11.50 | $138 |
| **S3** | 50GB + requests | $2.00 | $24 |
| **CloudFront** | 100GB transfer | $8.50 | $102 |
| **Route 53** | 1 hosted zone | $0.50 | $6 |
| **ALB** | 1 load balancer | $16.20 | $194.40 |
| **Data Transfer** | 50GB/month | $4.50 | $54 |
| **EBS** | 20GB GP2 storage | $2.00 | $24 |
| | | |
| **TOTAL** | | **$66.70/month** | **$806.40/year** |

### Optimized Production Setup

**Monthly Costs:**

| Service | Instance/Type | Monthly Cost | Notes |
|---------|---------------|--------------|--------|
| **ECS Fargate** | 0.25 vCPU, 512MB | $12.00 | Auto-scaling |
| **RDS** | db.t3.small (Multi-AZ) | $27.00 | High availability |
| **ElastiCache** | cache.t3.small | $23.00 | Better performance |
| **S3** | 200GB + requests | $6.00 | More storage |
| **CloudFront** | 500GB transfer | $25.00 | Global CDN |
| **Route 53** | 2 zones + health checks | $2.00 | Custom domain |
| **ALB** | 1 load balancer | $16.20 | Load balancing |
| **Data Transfer** | 200GB/month | $18.00 | Higher bandwidth |
| **Certificate Manager** | SSL certificates | $0.00 | Free |
| **CloudWatch** | Logs + monitoring | $5.00 | Monitoring |
| | | |
| **TOTAL** | | **$134.20/month** | **$1,610.40/year** |

### Enterprise/High Traffic Setup

**Monthly Costs (1000+ concurrent users):**

| Service | Instance/Type | Monthly Cost |
|---------|---------------|--------------|
| **ECS Fargate** | 2 vCPU, 4GB (3 tasks) | $180.00 |
| **RDS** | db.r5.large (Multi-AZ) | $350.00 |
| **ElastiCache** | cache.r5.large cluster | $200.00 |
| **S3** | 1TB + high requests | $30.00 |
| **CloudFront** | 2TB transfer | $150.00 |
| **Route 53** | Multiple zones | $5.00 |
| **ALB** | 2 load balancers | $32.40 |
| **Data Transfer** | 1TB/month | $90.00 |
| **WAF** | Web Application Firewall | $20.00 |
| **CloudWatch** | Detailed monitoring | $25.00 |
| **Backup/Disaster Recovery** | | $50.00 |
| | |
| **TOTAL** | | **$1,132.40/month** |

## 🎯 Cost Optimization Strategies

### 1. Reserved Instances (30-60% savings)
```bash
# 1-year Reserved Instance savings
# RDS db.t3.micro: $13.50 → $8.70 (36% savings)
# EC2 t3.micro: $8.50 → $5.50 (35% savings)
```

### 2. Spot Instances for Development
```bash
# Use spot instances for dev/staging (up to 90% savings)
aws ec2 request-spot-instances \
  --instance-count 1 \
  --type one-time \
  --launch-specification '{
    "ImageId": "ami-0c02fb55956c7d316",
    "InstanceType": "t3.small",
    "SecurityGroupIds": ["sg-xxx"]
  }'
```

### 3. S3 Storage Classes
```bash
# Automatically move old files to cheaper storage
aws s3api put-bucket-lifecycle-configuration \
  --bucket your-bucket \
  --lifecycle-configuration '{
    "Rules": [{
      "Status": "Enabled",
      "Transitions": [
        {
          "Days": 30,
          "StorageClass": "STANDARD_IA"
        },
        {
          "Days": 90,
          "StorageClass": "GLACIER"
        }
      ]
    }]
  }'
```

### 4. CloudWatch Cost Alarms
```bash
# Set up billing alerts
aws cloudwatch put-metric-alarm \
  --alarm-name "AWS-Billing-Alarm" \
  --alarm-description "Alert when AWS bill exceeds $50" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --threshold 50 \
  --comparison-operator GreaterThanThreshold
```

## 📊 Traffic-Based Cost Estimates

### Low Traffic (< 1000 users/month)
- **Free Tier**: $0/month (first year)
- **Post-Free**: $66/month
- **Users can handle**: 5,000-10,000

### Medium Traffic (10K users/month)
- **Cost**: $134/month
- **Users can handle**: 50,000-100,000
- **Revenue needed**: $134 ÷ $9.99 = 14 premium subscriptions

### High Traffic (100K+ users/month)
- **Cost**: $500-1,100/month
- **Users can handle**: 500,000+
- **Revenue needed**: $500 ÷ $9.99 = 51 premium subscriptions

## 🔄 Migration Path

**Start Free** → **AWS Free Tier** → **Minimal Paid** → **Optimized** → **Enterprise**

1. **Month 1-3**: Use completely free options (Netlify + Vercel + Supabase)
2. **Month 4-12**: Migrate to AWS Free Tier for better performance
3. **Month 13+**: Move to paid AWS services as you grow

## 💡 Recommendations

### For MVP/Testing (0-1K users)
✅ **Use Free Option 1** (Netlify + Vercel + Supabase)
- $0/month cost
- Easy to set up
- Perfect for validation

### For Growing Business (1K-10K users)
✅ **AWS Free Tier** → **Railway** ($5/month)
- Start with AWS free tier
- Migrate to Railway when free tier expires
- Much simpler management

### For Established Business (10K+ users)
✅ **Full AWS Deployment**
- Professional infrastructure
- Full control and scalability
- Worth the cost at this scale

The key is to start free, validate your product, then scale up as your revenue grows. Don't over-engineer for traffic you don't have yet!