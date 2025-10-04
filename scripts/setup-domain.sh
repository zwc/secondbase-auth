#!/bin/bash

# Setup auth.zwc.se domain for Secondbase Auth
# This script helps you create the ACM certificate and configure DNS

set -e

DOMAIN="auth.zwc.se"
PARENT_DOMAIN="zwc.se"
REGION="${CDK_DEFAULT_REGION:-eu-north-1}"

echo "🔐 Setting up domain: $DOMAIN"
echo "📍 Region: $REGION"
echo ""

# Step 1: Get Hosted Zone ID
echo "Step 1: Finding hosted zone for $PARENT_DOMAIN..."
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones \
  --query "HostedZones[?Name=='${PARENT_DOMAIN}.'].Id" \
  --output text | sed 's|/hostedzone/||')

if [ -z "$HOSTED_ZONE_ID" ]; then
  echo "❌ Error: Hosted zone for $PARENT_DOMAIN not found"
  echo "   Please create a hosted zone first:"
  echo "   aws route53 create-hosted-zone --name $PARENT_DOMAIN --caller-reference $(date +%s)"
  exit 1
fi

echo "✅ Found hosted zone: $HOSTED_ZONE_ID"
echo ""

# Step 2: Check if certificate exists
echo "Step 2: Checking for existing certificate..."
EXISTING_CERT=$(aws acm list-certificates \
  --region $REGION \
  --query "CertificateSummaryList[?DomainName=='$DOMAIN'].CertificateArn" \
  --output text)

if [ -n "$EXISTING_CERT" ]; then
  echo "✅ Certificate already exists: $EXISTING_CERT"
  CERT_ARN="$EXISTING_CERT"
else
  echo "📋 Requesting new certificate for $DOMAIN..."
  CERT_ARN=$(aws acm request-certificate \
    --domain-name $DOMAIN \
    --validation-method DNS \
    --region $REGION \
    --query "CertificateArn" \
    --output text)
  
  echo "✅ Certificate requested: $CERT_ARN"
  echo ""
  
  # Wait a moment for AWS to process
  sleep 3
fi

# Step 3: Get validation DNS record
echo "Step 3: Getting validation DNS record..."
VALIDATION_INFO=$(aws acm describe-certificate \
  --certificate-arn $CERT_ARN \
  --region $REGION \
  --query "Certificate.DomainValidationOptions[0].ResourceRecord" \
  --output json)

VALIDATION_NAME=$(echo $VALIDATION_INFO | jq -r '.Name')
VALIDATION_VALUE=$(echo $VALIDATION_INFO | jq -r '.Value')

if [ "$VALIDATION_NAME" = "null" ]; then
  echo "⏳ Certificate is already validated or validation record not yet available"
  
  # Check status
  STATUS=$(aws acm describe-certificate \
    --certificate-arn $CERT_ARN \
    --region $REGION \
    --query "Certificate.Status" \
    --output text)
  
  if [ "$STATUS" = "ISSUED" ]; then
    echo "✅ Certificate is already issued and ready!"
  else
    echo "⏳ Current status: $STATUS"
    echo "   Please wait a few moments and try again"
    echo "   Or manually create the validation record in Route53"
  fi
else
  echo "📝 Validation record:"
  echo "   Name:  $VALIDATION_NAME"
  echo "   Type:  CNAME"
  echo "   Value: $VALIDATION_VALUE"
  echo ""
  
  # Step 4: Create validation record in Route53
  echo "Step 4: Creating validation record in Route53..."
  
  cat > /tmp/change-batch-$$.json << EOF
{
  "Changes": [{
    "Action": "UPSERT",
    "ResourceRecordSet": {
      "Name": "$VALIDATION_NAME",
      "Type": "CNAME",
      "TTL": 300,
      "ResourceRecords": [{"Value": "$VALIDATION_VALUE"}]
    }
  }]
}
EOF
  
  aws route53 change-resource-record-sets \
    --hosted-zone-id $HOSTED_ZONE_ID \
    --change-batch file:///tmp/change-batch-$$.json \
    --output text > /dev/null
  
  rm /tmp/change-batch-$$.json
  
  echo "✅ Validation record created"
  echo ""
  
  # Step 5: Wait for validation
  echo "Step 5: Waiting for certificate validation..."
  echo "   This usually takes 5-30 minutes..."
  echo "   Checking every 30 seconds..."
  echo ""
  
  MAX_ATTEMPTS=60  # 30 minutes max
  ATTEMPT=0
  
  while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    STATUS=$(aws acm describe-certificate \
      --certificate-arn $CERT_ARN \
      --region $REGION \
      --query "Certificate.Status" \
      --output text)
    
    if [ "$STATUS" = "ISSUED" ]; then
      echo "✅ Certificate validated and issued!"
      break
    fi
    
    ATTEMPT=$((ATTEMPT + 1))
    echo "   Status: $STATUS (attempt $ATTEMPT/$MAX_ATTEMPTS)"
    sleep 30
  done
  
  if [ "$STATUS" != "ISSUED" ]; then
    echo "⏳ Validation is taking longer than expected"
    echo "   Current status: $STATUS"
    echo "   Please check AWS Console for details"
    echo "   Certificate ARN: $CERT_ARN"
    exit 1
  fi
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "📋 Add these to your .env file:"
echo ""
echo "HOSTED_ZONE_ID=$HOSTED_ZONE_ID"
echo "CERTIFICATE_ARN=$CERT_ARN"
echo ""
echo "Then deploy your stack:"
echo "  bun run deploy"
echo ""
