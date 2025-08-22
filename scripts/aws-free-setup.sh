#!/bin/bash

# SSErafy AWS Free Tier Setup Script
# This script sets up the entire AWS infrastructure using free tier services

set -e

echo "🚀 Setting up SSErafy on AWS Free Tier..."
echo "⚠️  Make sure you have AWS CLI configured and a new AWS account for free tier benefits"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Generate unique identifiers
TIMESTAMP=$(date +%s)
BUCKET_NAME="sserafy-files-${TIMESTAMP}"

echo -e "${YELLOW}Step 1: Setting up VPC and Security Groups...${NC}"

# Get default VPC ID
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=isDefault,Values=true" --query 'Vpcs[0].VpcId' --output text)
echo "Using default VPC: $VPC_ID"

# Create security group for web server
WEB_SG=$(aws ec2 create-security-group \
  --group-name "sserafy-web-sg-${TIMESTAMP}" \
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
  --group-name "sserafy-db-sg-${TIMESTAMP}" \
  --description "SSErafy Database Security Group" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

# Allow database access from web servers only
aws ec2 authorize-security-group-ingress --group-id $DB_SG --protocol tcp --port 5432 --source-group $WEB_SG
aws ec2 authorize-security-group-ingress --group-id $DB_SG --protocol tcp --port 6379 --source-group $WEB_SG

echo -e "${GREEN}✅ Security groups created:${NC}"
echo "Web SG: $WEB_SG"
echo "DB SG: $DB_SG"

echo -e "${YELLOW}Step 2: Creating S3 bucket...${NC}"

# Create S3 bucket (FREE TIER - 5GB)
aws s3 mb s3://$BUCKET_NAME

# Configure CORS for file uploads
cat > /tmp/cors-config.json << EOF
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

aws s3api put-bucket-cors --bucket $BUCKET_NAME --cors-configuration file:///tmp/cors-config.json

echo -e "${GREEN}✅ S3 bucket created: $BUCKET_NAME${NC}"

echo -e "${YELLOW}Step 3: Creating RDS PostgreSQL database...${NC}"

# Generate secure password
DB_PASSWORD=$(openssl rand -base64 16 | tr -d '=+/')

# Create default subnet group (if needed)
aws rds create-db-subnet-group \
  --db-subnet-group-name "sserafy-db-subnet-${TIMESTAMP}" \
  --db-subnet-group-description "SSErafy Database Subnet Group" \
  --subnet-ids $(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[*].SubnetId' --output text) \
  2>/dev/null || echo "Using existing subnet group"

# Create PostgreSQL database (FREE TIER)
aws rds create-db-instance \
  --db-instance-identifier "sserafy-db-${TIMESTAMP}" \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 15.4 \
  --master-username sserafy_admin \
  --master-user-password "$DB_PASSWORD" \
  --allocated-storage 20 \
  --storage-type gp2 \
  --vpc-security-group-ids $DB_SG \
  --db-subnet-group-name "sserafy-db-subnet-${TIMESTAMP}" \
  --no-publicly-accessible \
  --backup-retention-period 7 \
  --storage-encrypted

echo -e "${GREEN}✅ RDS PostgreSQL created (FREE TIER - 750 hours/month)${NC}"
echo -e "${YELLOW}⏳ Database will take 5-10 minutes to become available${NC}"

echo -e "${YELLOW}Step 4: Creating ElastiCache Redis...${NC}"

# Create cache subnet group
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name "sserafy-cache-subnet-${TIMESTAMP}" \
  --cache-subnet-group-description "SSErafy Cache Subnet Group" \
  --subnet-ids $(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[*].SubnetId' --output text)

# Create Redis cluster (FREE TIER)
aws elasticache create-cache-cluster \
  --cache-cluster-id "sserafy-redis-${TIMESTAMP}" \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --num-cache-nodes 1 \
  --cache-subnet-group-name "sserafy-cache-subnet-${TIMESTAMP}" \
  --security-group-ids $DB_SG

echo -e "${GREEN}✅ ElastiCache Redis created (FREE TIER - 750 hours/month)${NC}"

echo -e "${YELLOW}Step 5: Creating SSH key pair...${NC}"

# Create key pair for SSH
aws ec2 create-key-pair --key-name "sserafy-key-${TIMESTAMP}" --query 'KeyMaterial' --output text > "sserafy-key-${TIMESTAMP}.pem"
chmod 400 "sserafy-key-${TIMESTAMP}.pem"

echo -e "${GREEN}✅ SSH key created: sserafy-key-${TIMESTAMP}.pem${NC}"

echo -e "${YELLOW}Step 6: Creating user data script...${NC}"

# Create user data script
cat > /tmp/user-data.sh << 'EOF'
#!/bin/bash
yum update -y
yum install -y docker git nginx

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
yum install -y nodejs

# Install pnpm and pm2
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

    # Serve static files
    location / {
        root /var/www/html;
        try_files $uri $uri/ /index.html;
    }
}
EOL

service nginx reload

# Log setup completion
echo "User data script completed at $(date)" >> /var/log/sserafy-setup.log
EOF

echo -e "${YELLOW}Step 7: Launching EC2 instance...${NC}"

# Launch t3.micro instance (FREE TIER - 750 hours/month)
INSTANCE_ID=$(aws ec2 run-instances \
  --image-id ami-0c02fb55956c7d316 \
  --instance-type t3.micro \
  --key-name "sserafy-key-${TIMESTAMP}" \
  --security-group-ids $WEB_SG \
  --user-data file:///tmp/user-data.sh \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=sserafy-api-${TIMESTAMP}}]" \
  --query 'Instances[0].InstanceId' --output text)

echo -e "${GREEN}✅ EC2 instance launched: $INSTANCE_ID${NC}"
echo -e "${YELLOW}⏳ Instance will take 2-3 minutes to initialize...${NC}"

# Wait for instance to be running
aws ec2 wait instance-running --instance-ids $INSTANCE_ID

# Get public IP
PUBLIC_IP=$(aws ec2 describe-instances --instance-ids $INSTANCE_ID --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)

echo -e "${GREEN}🌐 Public IP: $PUBLIC_IP${NC}"

echo -e "${YELLOW}Step 8: Waiting for databases to become available...${NC}"

# Wait for RDS
echo "⏳ Waiting for RDS to be available (this may take 5-10 minutes)..."
aws rds wait db-instance-available --db-instance-identifier "sserafy-db-${TIMESTAMP}"

# Get database endpoint
DB_ENDPOINT=$(aws rds describe-db-instances --db-instance-identifier "sserafy-db-${TIMESTAMP}" --query 'DBInstances[0].Endpoint.Address' --output text)

# Wait for ElastiCache (it doesn't have a wait command, so we'll check manually)
echo "⏳ Waiting for ElastiCache to be available..."
while true; do
    STATUS=$(aws elasticache describe-cache-clusters --cache-cluster-id "sserafy-redis-${TIMESTAMP}" --query 'CacheClusters[0].CacheClusterStatus' --output text 2>/dev/null || echo "creating")
    if [ "$STATUS" == "available" ]; then
        break
    fi
    echo "ElastiCache status: $STATUS"
    sleep 30
done

# Get Redis endpoint
REDIS_ENDPOINT=$(aws elasticache describe-cache-clusters --cache-cluster-id "sserafy-redis-${TIMESTAMP}" --show-cache-node-info --query 'CacheClusters[0].CacheNodes[0].Endpoint.Address' --output text)

echo -e "${GREEN}✅ All services are now available!${NC}"
echo "📊 Database endpoint: $DB_ENDPOINT"
echo "🔴 Redis endpoint: $REDIS_ENDPOINT"

echo -e "${YELLOW}Step 9: Setting up billing alerts...${NC}"

# Set up billing alerts
aws cloudwatch put-metric-alarm \
  --alarm-name "SSErafy-Free-Tier-Alert" \
  --alarm-description "Alert when AWS bill exceeds $1" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=Currency,Value=USD \
  2>/dev/null || echo "Billing alerts require CloudWatch billing monitoring to be enabled"

echo -e "${GREEN}✅ Setup complete!${NC}"

# Create deployment info file
cat > deployment-info.txt << EOF
SSErafy AWS Free Tier Deployment Information
===========================================

Created: $(date)
Timestamp: ${TIMESTAMP}

Resources Created:
- EC2 Instance ID: ${INSTANCE_ID}
- Public IP: ${PUBLIC_IP}
- Web Security Group: ${WEB_SG}
- DB Security Group: ${DB_SG}
- S3 Bucket: ${BUCKET_NAME}
- RDS Database: sserafy-db-${TIMESTAMP}
- ElastiCache Redis: sserafy-redis-${TIMESTAMP}
- SSH Key: sserafy-key-${TIMESTAMP}.pem

Connection Details:
- Database Endpoint: ${DB_ENDPOINT}
- Redis Endpoint: ${REDIS_ENDPOINT}
- Database Password: ${DB_PASSWORD}

Next Steps:
1. SSH into your instance: ssh -i sserafy-key-${TIMESTAMP}.pem ec2-user@${PUBLIC_IP}
2. Clone your repository and deploy your code
3. Set up your environment variables with the connection details above
4. Configure your frontend to point to: http://${PUBLIC_IP}/api
5. Set up Stripe webhooks to point to: http://${PUBLIC_IP}/api/billing/webhook

Free Tier Limits:
- EC2: 750 hours/month (24/7 for 31 days)
- RDS: 750 hours/month (24/7 for 31 days)  
- ElastiCache: 750 hours/month (24/7 for 31 days)
- S3: 5 GB storage, 20K GET requests, 2K PUT requests
- Data Transfer: 15 GB outbound per month

⚠️ IMPORTANT: Set up billing alerts in AWS Console to avoid unexpected charges!

To deploy your application:
./deploy-to-ec2.sh ${PUBLIC_IP} sserafy-key-${TIMESTAMP}.pem "${DB_ENDPOINT}" "${REDIS_ENDPOINT}" "${DB_PASSWORD}" "${BUCKET_NAME}"
EOF

echo -e "${GREEN}📄 Deployment information saved to: deployment-info.txt${NC}"

# Create deployment script
cat > deploy-to-ec2.sh << 'EOF'
#!/bin/bash

if [ $# -ne 6 ]; then
    echo "Usage: $0 <public_ip> <key_file> <db_endpoint> <redis_endpoint> <db_password> <s3_bucket>"
    exit 1
fi

PUBLIC_IP=$1
KEY_FILE=$2
DB_ENDPOINT=$3
REDIS_ENDPOINT=$4
DB_PASSWORD=$5
S3_BUCKET=$6

echo "🚀 Deploying SSErafy to EC2 instance..."

# Wait for instance to be fully initialized
echo "⏳ Waiting for instance to be ready..."
sleep 60

# Deploy code
ssh -o StrictHostKeyChecking=no -i "$KEY_FILE" ec2-user@"$PUBLIC_IP" << EOSSH
set -e

echo "📦 Cloning repository..."
cd /home/ec2-user/sserafy

# Replace with your actual GitHub repository
git clone https://github.com/yourusername/sserafy.git . || echo "Repository already exists"

echo "📦 Installing dependencies..."
pnpm install

echo "🔨 Building API..."
pnpm build:api

echo "📝 Creating environment file..."
cat > apps/api/.env.production << EOENV
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://sserafy_admin:${DB_PASSWORD}@${DB_ENDPOINT}:5432/postgres
REDIS_URL=redis://${REDIS_ENDPOINT}:6379
JWT_ACCESS_SECRET=\$(openssl rand -base64 64)
JWT_REFRESH_SECRET=\$(openssl rand -base64 64)
FRONTEND_URL=http://${PUBLIC_IP}
AWS_S3_BUCKET=${S3_BUCKET}
AWS_REGION=us-east-1
STRIPE_SECRET_KEY=sk_test_your_stripe_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
STRIPE_PREMIUM_PRICE_ID=price_your_price_id_here
EOENV

echo "🗄️ Running database migrations..."
cd apps/api
DATABASE_URL=postgresql://sserafy_admin:${DB_PASSWORD}@${DB_ENDPOINT}:5432/postgres pnpm db:migrate:deploy

echo "🚀 Starting application with PM2..."
pm2 start dist/index.js --name "sserafy-api" || pm2 restart "sserafy-api"
pm2 startup || true
pm2 save

echo "✅ Application deployed successfully!"
echo "🌐 API available at: http://${PUBLIC_IP}/api/health"

EOSSH

echo -e "\033[0;32m✅ Deployment complete!\033[0m"
echo "🌐 Your API is available at: http://$PUBLIC_IP/api/health"
echo "📝 Don't forget to:"
echo "   1. Update your Stripe keys in the environment file"
echo "   2. Deploy your frontend to point to: http://$PUBLIC_IP/api"
echo "   3. Set up your domain and SSL certificate if needed"

EOF

chmod +x deploy-to-ec2.sh

echo -e "${GREEN}"
echo "🎉 AWS Free Tier setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Review deployment-info.txt for all connection details"
echo "2. Run: ./deploy-to-ec2.sh to deploy your application"
echo "3. Update your Stripe configuration"
echo "4. Deploy your frontend to point to: http://$PUBLIC_IP/api"
echo ""
echo "Your infrastructure is now running on AWS Free Tier (12 months free)!"
echo -e "${NC}"