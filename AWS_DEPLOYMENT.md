# AWS Production Deployment Guide

This guide walks you through deploying SSErafy to AWS with a custom domain for production scalability.

## Overview

We'll set up:
- **Frontend**: React app on S3 + CloudFront CDN
- **Backend**: Node.js API on ECS Fargate
- **Database**: RDS PostgreSQL
- **Cache**: ElastiCache Redis  
- **Files**: S3 bucket for user uploads
- **Domain**: Route 53 + Certificate Manager for SSL

**Estimated monthly cost**: $75-130 (scales with usage)

## Prerequisites

- AWS Account with billing enabled
- Domain name (can be purchased through Route 53)
- AWS CLI installed and configured locally
- Docker installed locally

## Step 1: Domain & SSL Setup

### 1.1 Set up Route 53 Hosted Zone

```bash
# If buying domain through AWS (recommended for easy DNS management)
# Go to Route 53 → Registered domains → Register domain

# If using existing domain, create hosted zone:
aws route53 create-hosted-zone \
  --name yourdomain.com \
  --caller-reference $(date +%s)
```

### 1.2 Request SSL Certificates

```bash
# Go to Certificate Manager (ACM) in us-east-1 region
# Request public certificate for:
# - yourdomain.com
# - *.yourdomain.com  
# - api.yourdomain.com

# Use DNS validation - ACM will create DNS records in Route 53 automatically
```

## Step 2: Infrastructure Setup

### 2.1 Create VPC and Security Groups

Create `infrastructure/aws-setup.sh`:

```bash
#!/bin/bash

# Create VPC
VPC_ID=$(aws ec2 create-vpc --cidr-block 10.0.0.0/16 --query 'Vpc.VpcId' --output text)
echo "Created VPC: $VPC_ID"

# Create public subnets (for ALB)
SUBNET_1=$(aws ec2 create-subnet --vpc-id $VPC_ID --cidr-block 10.0.1.0/24 --availability-zone us-east-1a --query 'Subnet.SubnetId' --output text)
SUBNET_2=$(aws ec2 create-subnet --vpc-id $VPC_ID --cidr-block 10.0.2.0/24 --availability-zone us-east-1b --query 'Subnet.SubnetId' --output text)

# Create private subnets (for ECS, RDS, ElastiCache)  
PRIVATE_SUBNET_1=$(aws ec2 create-subnet --vpc-id $VPC_ID --cidr-block 10.0.3.0/24 --availability-zone us-east-1a --query 'Subnet.SubnetId' --output text)
PRIVATE_SUBNET_2=$(aws ec2 create-subnet --vpc-id $VPC_ID --cidr-block 10.0.4.0/24 --availability-zone us-east-1b --query 'Subnet.SubnetId' --output text)

# Create Internet Gateway
IGW_ID=$(aws ec2 create-internet-gateway --query 'InternetGateway.InternetGatewayId' --output text)
aws ec2 attach-internet-gateway --vpc-id $VPC_ID --internet-gateway-id $IGW_ID

# Security groups
ALB_SG=$(aws ec2 create-security-group --group-name sserafy-alb-sg --description "ALB Security Group" --vpc-id $VPC_ID --query 'GroupId' --output text)
ECS_SG=$(aws ec2 create-security-group --group-name sserafy-ecs-sg --description "ECS Security Group" --vpc-id $VPC_ID --query 'GroupId' --output text)
RDS_SG=$(aws ec2 create-security-group --group-name sserafy-rds-sg --description "RDS Security Group" --vpc-id $VPC_ID --query 'GroupId' --output text)

# Configure security group rules
aws ec2 authorize-security-group-ingress --group-id $ALB_SG --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $ALB_SG --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $ECS_SG --protocol tcp --port 3001 --source-group $ALB_SG
aws ec2 authorize-security-group-ingress --group-id $RDS_SG --protocol tcp --port 5432 --source-group $ECS_SG

echo "Infrastructure created successfully!"
echo "VPC: $VPC_ID"
echo "Subnets: $SUBNET_1, $SUBNET_2 (public), $PRIVATE_SUBNET_1, $PRIVATE_SUBNET_2 (private)"
echo "Security Groups: ALB=$ALB_SG, ECS=$ECS_SG, RDS=$RDS_SG"
```

### 2.2 Create RDS Database

```bash
# Create DB subnet group
aws rds create-db-subnet-group \
  --db-subnet-group-name sserafy-db-subnet \
  --db-subnet-group-description "SSErafy Database Subnet Group" \
  --subnet-ids $PRIVATE_SUBNET_1 $PRIVATE_SUBNET_2

# Create PostgreSQL database
aws rds create-db-instance \
  --db-instance-identifier sserafy-prod-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 15.4 \
  --master-username sserafy_admin \
  --master-user-password "$(openssl rand -base64 32)" \
  --allocated-storage 20 \
  --storage-type gp2 \
  --db-subnet-group-name sserafy-db-subnet \
  --vpc-security-group-ids $RDS_SG \
  --backup-retention-period 7 \
  --storage-encrypted \
  --no-publicly-accessible
```

### 2.3 Create ElastiCache Redis

```bash
# Create cache subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name sserafy-cache-subnet \
  --cache-subnet-group-description "SSErafy Cache Subnet Group" \
  --subnet-ids $PRIVATE_SUBNET_1 $PRIVATE_SUBNET_2

# Create Redis cluster
aws elasticache create-cache-cluster \
  --cache-cluster-id sserafy-prod-redis \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --num-cache-nodes 1 \
  --cache-subnet-group-name sserafy-cache-subnet \
  --security-group-ids $RDS_SG
```

### 2.4 Create S3 Buckets

```bash
# Bucket for user file uploads
aws s3 mb s3://sserafy-files-prod-$(date +%s)

# Bucket for frontend static files  
aws s3 mb s3://sserafy-frontend-prod-$(date +%s)

# Configure CORS for file upload bucket
aws s3api put-bucket-cors \
  --bucket sserafy-files-prod-$(date +%s) \
  --cors-configuration file://s3-cors-config.json
```

Create `s3-cors-config.json`:
```json
{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedOrigins": ["https://yourdomain.com"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

## Step 3: Backend Deployment (ECS)

### 3.1 Create ECR Repository

```bash
# Create repository for Docker images
aws ecr create-repository --repository-name sserafy-api

# Get login token
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin 123456789012.dkr.ecr.us-east-1.amazonaws.com
```

### 3.2 Build and Push Docker Image

Create `apps/api/Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy package files
COPY package*.json pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages ./packages

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY apps/api ./apps/api
COPY turbo.json ./

# Build the application  
RUN pnpm build:api

# Generate Prisma client
RUN cd apps/api && pnpm db:generate

EXPOSE 3001

CMD ["pnpm", "start"]
```

Build and push:
```bash
# Build image
docker build -f apps/api/Dockerfile -t sserafy-api .

# Tag for ECR
docker tag sserafy-api:latest 123456789012.dkr.ecr.us-east-1.amazonaws.com/sserafy-api:latest

# Push to ECR
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/sserafy-api:latest
```

### 3.3 Store Environment Variables in Parameter Store

```bash
# Database URL (get from RDS console)
aws ssm put-parameter \
  --name "/sserafy/prod/database-url" \
  --value "postgresql://sserafy_admin:password@your-rds-endpoint:5432/postgres" \
  --type "SecureString"

# Redis URL (get from ElastiCache console)
aws ssm put-parameter \
  --name "/sserafy/prod/redis-url" \
  --value "redis://your-redis-endpoint:6379" \
  --type "SecureString"

# JWT secrets
aws ssm put-parameter \
  --name "/sserafy/prod/jwt-access-secret" \
  --value "$(openssl rand -base64 64)" \
  --type "SecureString"

aws ssm put-parameter \
  --name "/sserafy/prod/jwt-refresh-secret" \
  --value "$(openssl rand -base64 64)" \
  --type "SecureString"

# Frontend URL
aws ssm put-parameter \
  --name "/sserafy/prod/frontend-url" \
  --value "https://yourdomain.com" \
  --type "String"

# Stripe keys (get from Stripe dashboard)
aws ssm put-parameter \
  --name "/sserafy/prod/stripe-secret-key" \
  --value "sk_live_your_key_here" \
  --type "SecureString"

aws ssm put-parameter \
  --name "/sserafy/prod/stripe-webhook-secret" \
  --value "whsec_your_secret_here" \
  --type "SecureString"

aws ssm put-parameter \
  --name "/sserafy/prod/stripe-premium-price-id" \
  --value "price_your_price_id_here" \
  --type "SecureString"
```

### 3.4 Create ECS Cluster and Service

Create `ecs-task-definition.json`:

```json
{
  "family": "sserafy-api",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::123456789012:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::123456789012:role/ecsTaskRole",
  "containerDefinitions": [
    {
      "name": "sserafy-api",
      "image": "123456789012.dkr.ecr.us-east-1.amazonaws.com/sserafy-api:latest",
      "portMappings": [
        {
          "containerPort": 3001,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        },
        {
          "name": "PORT",
          "value": "3001"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "/sserafy/prod/database-url"
        },
        {
          "name": "REDIS_URL", 
          "valueFrom": "/sserafy/prod/redis-url"
        },
        {
          "name": "JWT_ACCESS_SECRET",
          "valueFrom": "/sserafy/prod/jwt-access-secret"
        },
        {
          "name": "JWT_REFRESH_SECRET",
          "valueFrom": "/sserafy/prod/jwt-refresh-secret"
        },
        {
          "name": "FRONTEND_URL",
          "valueFrom": "/sserafy/prod/frontend-url"
        },
        {
          "name": "STRIPE_SECRET_KEY",
          "valueFrom": "/sserafy/prod/stripe-secret-key"
        },
        {
          "name": "STRIPE_WEBHOOK_SECRET",
          "valueFrom": "/sserafy/prod/stripe-webhook-secret"
        },
        {
          "name": "STRIPE_PREMIUM_PRICE_ID",
          "valueFrom": "/sserafy/prod/stripe-premium-price-id"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/sserafy-api",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost:3001/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3
      }
    }
  ]
}
```

Deploy ECS:
```bash
# Create log group
aws logs create-log-group --log-group-name /ecs/sserafy-api

# Create ECS cluster
aws ecs create-cluster --cluster-name sserafy-prod

# Register task definition
aws ecs register-task-definition --cli-input-json file://ecs-task-definition.json

# Create service
aws ecs create-service \
  --cluster sserafy-prod \
  --service-name sserafy-api-service \
  --task-definition sserafy-api \
  --desired-count 1 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$PRIVATE_SUBNET_1,$PRIVATE_SUBNET_2],securityGroups=[$ECS_SG],assignPublicIp=DISABLED}"
```

### 3.5 Create Application Load Balancer

```bash
# Create ALB
ALB_ARN=$(aws elbv2 create-load-balancer \
  --name sserafy-api-alb \
  --subnets $SUBNET_1 $SUBNET_2 \
  --security-groups $ALB_SG \
  --query 'LoadBalancers[0].LoadBalancerArn' --output text)

# Create target group
TG_ARN=$(aws elbv2 create-target-group \
  --name sserafy-api-targets \
  --protocol HTTP \
  --port 3001 \
  --vpc-id $VPC_ID \
  --target-type ip \
  --health-check-path /health \
  --query 'TargetGroups[0].TargetGroupArn' --output text)

# Create HTTPS listener (use your SSL certificate ARN)
aws elbv2 create-listener \
  --load-balancer-arn $ALB_ARN \
  --protocol HTTPS \
  --port 443 \
  --certificates CertificateArn=arn:aws:acm:us-east-1:123456789012:certificate/your-cert-id \
  --default-actions Type=forward,TargetGroupArn=$TG_ARN

# Update ECS service to use target group
aws ecs update-service \
  --cluster sserafy-prod \
  --service sserafy-api-service \
  --load-balancers targetGroupArn=$TG_ARN,containerName=sserafy-api,containerPort=3001
```

## Step 4: Frontend Deployment (S3 + CloudFront)

### 4.1 Build Frontend

```bash
cd apps/web

# Create production environment file
cat > .env.production << EOF
VITE_API_URL=https://api.yourdomain.com
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_your_key_here
EOF

# Build for production
pnpm build
```

### 4.2 Deploy to S3

```bash
# Upload build files to S3
aws s3 sync dist/ s3://sserafy-frontend-prod-$(date +%s) --delete

# Configure bucket for static website hosting
aws s3 website s3://sserafy-frontend-prod-$(date +%s) \
  --index-document index.html \
  --error-document index.html
```

### 4.3 Create CloudFront Distribution

Create `cloudfront-config.json`:

```json
{
  "CallerReference": "sserafy-frontend-$(date +%s)",
  "Comment": "SSErafy Frontend CDN",
  "DefaultRootObject": "index.html",
  "Origins": {
    "Quantity": 1,
    "Items": [
      {
        "Id": "S3-sserafy-frontend",
        "DomainName": "sserafy-frontend-prod-1234567890.s3.us-east-1.amazonaws.com",
        "S3OriginConfig": {
          "OriginAccessIdentity": ""
        }
      }
    ]
  },
  "DefaultCacheBehavior": {
    "TargetOriginId": "S3-sserafy-frontend",
    "ViewerProtocolPolicy": "redirect-to-https",
    "Compress": true,
    "ForwardedValues": {
      "QueryString": false,
      "Cookies": {
        "Forward": "none"
      }
    },
    "TrustedSigners": {
      "Enabled": false,
      "Quantity": 0
    },
    "MinTTL": 0,
    "SmoothStreaming": false
  },
  "Aliases": {
    "Quantity": 1,
    "Items": ["yourdomain.com"]
  },
  "ViewerCertificate": {
    "AcmCertificateArn": "arn:aws:acm:us-east-1:123456789012:certificate/your-cert-id",
    "SSLSupportMethod": "sni-only",
    "MinimumProtocolVersion": "TLSv1.2_2021"
  },
  "CustomErrorResponses": {
    "Quantity": 1,
    "Items": [
      {
        "ErrorCode": 404,
        "ResponsePagePath": "/index.html",
        "ResponseCode": "200",
        "ErrorCachingMinTTL": 300
      }
    ]
  }
}
```

Deploy CloudFront:
```bash
aws cloudfront create-distribution --distribution-config file://cloudfront-config.json
```

## Step 5: DNS Configuration

### 5.1 Create Route 53 Records

```bash
# Get CloudFront distribution domain name from console
CLOUDFRONT_DOMAIN="d123456789.cloudfront.net"

# Get ALB domain name from console  
ALB_DOMAIN="sserafy-api-alb-123456789.us-east-1.elb.amazonaws.com"

# Create A record for main domain (CloudFront)
aws route53 change-resource-record-sets \
  --hosted-zone-id Z123456789 \
  --change-batch '{
    "Changes": [
      {
        "Action": "CREATE",
        "ResourceRecordSet": {
          "Name": "yourdomain.com",
          "Type": "A",
          "AliasTarget": {
            "DNSName": "'$CLOUDFRONT_DOMAIN'",
            "EvaluateTargetHealth": false,
            "HostedZoneId": "Z2FDTNDATAQYW2"
          }
        }
      }
    ]
  }'

# Create A record for API subdomain (ALB)
aws route53 change-resource-record-sets \
  --hosted-zone-id Z123456789 \
  --change-batch '{
    "Changes": [
      {
        "Action": "CREATE",
        "ResourceRecordSet": {
          "Name": "api.yourdomain.com",
          "Type": "A", 
          "AliasTarget": {
            "DNSName": "'$ALB_DOMAIN'",
            "EvaluateTargetHealth": false,
            "HostedZoneId": "Z35SXDOTRQ7X7K"
          }
        }
      }
    ]
  }'
```

## Step 6: Stripe Configuration

### 6.1 Configure Stripe Webhooks

1. **Go to Stripe Dashboard** → Developers → Webhooks
2. **Add endpoint**: `https://api.yourdomain.com/billing/webhook`
3. **Select events**:
   - `checkout.session.completed`
   - `invoice.payment_succeeded` 
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. **Copy webhook secret** and update Parameter Store:

```bash
aws ssm put-parameter \
  --name "/sserafy/prod/stripe-webhook-secret" \
  --value "whsec_your_webhook_secret_here" \
  --type "SecureString" \
  --overwrite
```

### 6.2 Create Premium Plan in Stripe

1. **Go to Products** in Stripe Dashboard
2. **Create product**: "SSErafy Premium" 
3. **Add price**: $9.99/month recurring
4. **Copy price ID** and update Parameter Store:

```bash
aws ssm put-parameter \
  --name "/sserafy/prod/stripe-premium-price-id" \
  --value "price_your_price_id_here" \
  --type "SecureString" \
  --overwrite
```

## Step 7: Database Migration

```bash
# Run database migrations
# Connect to ECS task or use local environment with production DATABASE_URL

# Install dependencies locally
pnpm install

# Run migrations
DATABASE_URL="postgresql://sserafy_admin:password@your-rds-endpoint:5432/postgres" \
  pnpm db:migrate:deploy

# Generate Prisma client  
pnpm db:generate
```

## Step 8: Testing & Verification

### 8.1 Health Check Endpoints

```bash
# Test backend API
curl https://api.yourdomain.com/health

# Test frontend
curl https://yourdomain.com
```

### 8.2 Test Complete Flow

1. **Visit** `https://yourdomain.com`
2. **Register** a new account
3. **Upload** a music file
4. **Go to billing page** and upgrade to premium
5. **Complete** Stripe checkout
6. **Verify** webhook was received and user has premium access
7. **Access** premium features (Library, Practice pages)

## Step 9: Monitoring & Maintenance

### 9.1 CloudWatch Dashboards

Create dashboards to monitor:
- ECS CPU/Memory usage
- RDS connections and performance
- ALB request metrics
- CloudFront cache hit rates

### 9.2 Alerts

Set up CloudWatch alarms for:
- High CPU usage (>80%)
- Database connection errors
- Application errors (5xx responses)
- High response times (>2 seconds)

### 9.3 Backup Strategy

- **RDS**: Automated backups enabled (7 days retention)
- **S3**: Enable versioning and cross-region replication for user files
- **Code**: Git repository with CI/CD for deployments

## Cost Optimization

### Production Tips

1. **Use Reserved Instances** for RDS and ElastiCache (30-60% savings)
2. **Enable S3 Intelligent Tiering** for user uploads
3. **Set up CloudWatch billing alerts**
4. **Use AWS Budgets** to track spending
5. **Review and cleanup unused resources monthly**

### Estimated Monthly Costs

- **ECS Fargate**: $15-30 (0.25 vCPU, 512 MB)
- **RDS t3.micro**: $15-20
- **ElastiCache t3.micro**: $15-20
- **S3 + CloudFront**: $10-25 (depends on traffic)
- **Route 53**: $1
- **Application Load Balancer**: $20
- **Data Transfer**: $10-30 (depends on traffic)

**Total estimated**: $85-150/month

## Deployment Automation

For easier deployments, consider setting up:

1. **AWS CDK** or **Terraform** for infrastructure as code
2. **GitHub Actions** or **AWS CodePipeline** for CI/CD
3. **Docker Compose** for local development that matches production
4. **AWS Systems Manager Session Manager** for secure access to ECS tasks

## Troubleshooting

### Common Issues

1. **ECS tasks not starting**: Check CloudWatch logs, verify security groups
2. **Database connection fails**: Check security group rules, verify connection string
3. **SSL certificate not working**: Ensure certificate is validated and domains match
4. **Stripe webhooks failing**: Check ALB access logs, verify endpoint URL
5. **CORS errors**: Update S3 CORS config and verify frontend URL

### Useful Commands

```bash
# View ECS service status
aws ecs describe-services --cluster sserafy-prod --services sserafy-api-service

# View ECS task logs
aws logs tail /ecs/sserafy-api --follow

# Check ALB health 
aws elbv2 describe-target-health --target-group-arn $TG_ARN

# Test API directly
curl -I https://api.yourdomain.com/health
```

This AWS deployment provides a production-ready, scalable architecture that can handle significant traffic while maintaining security and reliability. The infrastructure will auto-scale based on demand and provides comprehensive monitoring and backup capabilities.