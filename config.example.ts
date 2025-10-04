/**
 * Example configuration file
 * Copy this to config.ts and fill in your values
 */

export const config = {
  // AWS Configuration
  account: process.env.CDK_DEFAULT_ACCOUNT || "your-aws-account-id",
  region: process.env.CDK_DEFAULT_REGION || "eu-north-1",

  // Domain Configuration
  domain: "auth.zwc.se",
  hostedZoneId: process.env.HOSTED_ZONE_ID || "your-hosted-zone-id",
  certificateArn:
    process.env.CERTIFICATE_ARN ||
    "arn:aws:acm:eu-north-1:account:certificate/certificate-id",

  // Application Configuration
  roles: {
    Editor: {
      description: "Editor access to content",
      scopes: ["editor"],
    },
    Developer: {
      description: "Developer access to API and integrations",
      scopes: ["developer", "editor"],
    },
    Admin: {
      description: "Admin access to company settings",
      scopes: ["admin", "editor"],
    },
    Master: {
      description: "Master access for internal superadmin",
      scopes: ["master", "admin", "developer", "editor"],
    },
  },
};
