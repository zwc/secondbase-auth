# Deployment Guide

This guide will help you deploy the Secondbase Auth stack to your AWS account.

## Prerequisites

1. **AWS Account**: You need an AWS account with admin permissions
2. **Bun**: Install Bun from https://bun.sh
3. **AWS CLI**: Install and configure AWS CLI with your credentials
4. **Domain**: A domain name managed in Route53
5. **Certificate**: An ACM certificate for your domain in the deployment region

## Step 1: Prepare Your Domain

### Create or Import a Hosted Zone in Route53

```bash
# If you don't have a hosted zone yet
aws route53 create-hosted-zone \
  --name zwc.se \
  --caller-reference $(date +%s)
```

Note the Hosted Zone ID from the output.

### Request an ACM Certificate

```bash
# Request a certificate for auth.zwc.se
aws acm request-certificate \
  --domain-name auth.zwc.se \
  --validation-method DNS \
  --region eu-north-1
```

Follow the validation process to prove domain ownership.

## Step 2: Configure Environment

Set the required environment variables:

```bash
export CDK_DEFAULT_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
export CDK_DEFAULT_REGION=eu-north-1
export HOSTED_ZONE_ID=Z1234567890ABC  # Your Route53 hosted zone ID
export CERTIFICATE_ARN=arn:aws:acm:eu-north-1:123456789012:certificate/...  # Your ACM certificate ARN
```

## Step 3: Bootstrap CDK (First Time Only)

If this is your first CDK deployment in this account/region:

```bash
npx cdk bootstrap aws://${CDK_DEFAULT_ACCOUNT}/${CDK_DEFAULT_REGION}
```

## Step 4: Install Dependencies

```bash
bun install
```

## Step 5: Run Tests

Ensure all tests pass before deploying:

```bash
bun test
```

## Step 6: Review Changes

Synthesize and review the CloudFormation template:

```bash
bun run synth
```

View the differences that will be deployed:

```bash
bun run diff
```

## Step 7: Deploy

Deploy the stack to AWS:

```bash
bun run deploy
```

The deployment will create:
- Cognito User Pool with custom attributes
- Cognito User Pool Client
- Cognito Resource Server with custom scopes
- Lambda functions for pre-token generation and auth API
- API Gateway HTTP API
- Custom domain mapping (auth.zwc.se)
- Route53 A record pointing to API Gateway

## Step 8: Verify Deployment

After deployment, CDK will output important values:

```
✅  SecondbaseAuthStack

Outputs:
SecondbaseAuthStack.UserPoolId = eu-north-1_xxxxxxxxx
SecondbaseAuthStack.UserPoolClientId = xxxxxxxxxxxxxxxxxxxx
SecondbaseAuthStack.ApiUrl = https://xxxxxxxxxx.execute-api.eu-north-1.amazonaws.com
SecondbaseAuthStack.CustomDomain = https://auth.zwc.se
```

Test the API:

```bash
# Test signup
curl -X POST https://auth.zwc.se/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123!",
    "companyId": "company-123",
    "role": "Editor",
    "projects": ["project-1"]
  }'

# Test login
curl -X POST https://auth.zwc.se/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123!"
  }'
```

## Step 9: Set Up GitHub Actions (Optional)

To enable automated deployments:

1. **Create an OIDC Provider** in AWS IAM for GitHub Actions
2. **Create an IAM Role** with CDK deployment permissions
3. **Add GitHub Secrets**:
   - `AWS_ACCOUNT_ID`: Your AWS account ID
   - `AWS_DEPLOY_ROLE_ARN`: The IAM role ARN created above
   - `HOSTED_ZONE_ID`: Your Route53 hosted zone ID
   - `CERTIFICATE_ARN`: Your ACM certificate ARN

### Create OIDC Provider

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1
```

### Create IAM Role

Create a file `github-actions-trust-policy.json`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::YOUR_ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:YOUR_GITHUB_USERNAME/secondbase-auth:*"
        }
      }
    }
  ]
}
```

Create the role:

```bash
aws iam create-role \
  --role-name GitHubActionsDeployRole \
  --assume-role-policy-document file://github-actions-trust-policy.json

aws iam attach-role-policy \
  --role-name GitHubActionsDeployRole \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
```

## Updating the Stack

To update after making changes:

```bash
# Run tests
bun test

# Review changes
bun run diff

# Deploy updates
bun run deploy
```

## Destroying the Stack

To remove all resources (⚠️ this will delete your user pool and all users):

```bash
npx cdk destroy
```

## Troubleshooting

### Certificate Validation Pending

If the ACM certificate is stuck in "Pending Validation":
1. Check that you've added the DNS validation records to Route53
2. Wait up to 30 minutes for DNS propagation

### Lambda Function Errors

Check CloudWatch Logs:
```bash
aws logs tail /aws/lambda/SecondbaseAuthStack-PreTokenGenerationLambda --follow
aws logs tail /aws/lambda/SecondbaseAuthStack-AuthLambda --follow
```

### API Gateway 403 Errors

Ensure CORS is properly configured and the custom domain DNS has propagated.

### User Pool Errors

Check the Cognito console for detailed error messages and user pool settings.

## Cost Monitoring

Set up a billing alert:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name secondbase-auth-billing \
  --alarm-description "Alert when costs exceed $20" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 21600 \
  --evaluation-periods 1 \
  --threshold 20 \
  --comparison-operator GreaterThanThreshold
```

## Support

For issues, please open a GitHub issue with:
- Error messages
- CloudWatch logs
- Steps to reproduce
