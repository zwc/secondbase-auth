#!/usr/bin/env bun
import "source-map-support/register";
import { App } from "aws-cdk-lib";
import { SecondbaseAuthStack } from "./lib/auth-stack";

const app = new App();

new SecondbaseAuthStack(app, "SecondbaseAuthStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || "eu-north-1",
  },
  domain: "auth.zwc.se",
  hostedZoneId: process.env.HOSTED_ZONE_ID,
  certificateArn: process.env.CERTIFICATE_ARN,
});
