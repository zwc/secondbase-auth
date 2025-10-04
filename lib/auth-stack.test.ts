import { test, expect, describe } from "bun:test";
import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { SecondbaseAuthStack } from "./auth-stack";

describe("SecondbaseAuthStack", () => {
  test("creates Cognito User Pool with custom attributes", () => {
    const app = new App();
    const stack = new SecondbaseAuthStack(app, "TestStack", {
      env: { account: "123456789012", region: "eu-north-1" },
      domain: "auth.test.com",
    });

    const template = Template.fromStack(stack);

    // Check that User Pool exists
    template.resourceCountIs("AWS::Cognito::UserPool", 1);

    // Check for custom attributes (companyId, role)
    template.hasResourceProperties("AWS::Cognito::UserPool", {
      Schema: [
        {
          Name: "email",
          Required: true,
          Mutable: false,
        },
        {
          Name: "companyId",
          AttributeDataType: "String",
          Mutable: true,
        },
        {
          Name: "role",
          AttributeDataType: "String",
          Mutable: true,
        },
        {
          Name: "projects",
          AttributeDataType: "String",
          Mutable: true,
        },
      ],
    });
  });

  test("creates User Pool Client with proper OAuth configuration", () => {
    const app = new App();
    const stack = new SecondbaseAuthStack(app, "TestStack", {
      env: { account: "123456789012", region: "eu-north-1" },
      domain: "auth.test.com",
    });

    const template = Template.fromStack(stack);

    // Check that the client exists and has the right auth flows (order-independent)
    template.resourceCountIs("AWS::Cognito::UserPoolClient", 1);
    const resources = template.findResources("AWS::Cognito::UserPoolClient");
    const clientResource = Object.values(resources)[0];
    
    expect(clientResource.Properties.ExplicitAuthFlows).toContain("ALLOW_USER_PASSWORD_AUTH");
    expect(clientResource.Properties.ExplicitAuthFlows).toContain("ALLOW_REFRESH_TOKEN_AUTH");
    expect(clientResource.Properties.ExplicitAuthFlows).toContain("ALLOW_USER_SRP_AUTH");
    expect(clientResource.Properties.GenerateSecret).toBe(false);
  });

  test("creates Resource Server with custom scopes", () => {
    const app = new App();
    const stack = new SecondbaseAuthStack(app, "TestStack", {
      env: { account: "123456789012", region: "eu-north-1" },
      domain: "auth.test.com",
    });

    const template = Template.fromStack(stack);

    // Check for Resource Server with custom scopes for CMS
    template.hasResourceProperties("AWS::Cognito::UserPoolResourceServer", {
      Identifier: "secondbase-cms",
      Scopes: [
        {
          ScopeName: "editor",
          ScopeDescription: "Editor access to content",
        },
        {
          ScopeName: "admin",
          ScopeDescription: "Admin access to company settings",
        },
        {
          ScopeName: "developer",
          ScopeDescription: "Developer access to API and integrations",
        },
        {
          ScopeName: "master",
          ScopeDescription: "Master access for internal superadmin",
        },
      ],
    });
  });

  test("creates Lambda functions for auth operations", () => {
    const app = new App();
    const stack = new SecondbaseAuthStack(app, "TestStack", {
      env: { account: "123456789012", region: "eu-north-1" },
      domain: "auth.test.com",
    });

    const template = Template.fromStack(stack);

    // Should have Lambda function for pre-token generation
    template.hasResourceProperties("AWS::Lambda::Function", {
      Runtime: "nodejs20.x",
      Handler: "index.handler",
    });
  });

  test("creates API Gateway with custom domain", () => {
    const app = new App();
    const stack = new SecondbaseAuthStack(app, "TestStack", {
      env: { account: "123456789012", region: "eu-north-1" },
      domain: "auth.test.com",
      hostedZoneId: "Z1234567890ABC",
      certificateArn: "arn:aws:acm:eu-north-1:123456789012:certificate/12345678-1234-1234-1234-123456789012",
    });

    const template = Template.fromStack(stack);

    // Check for HTTP API
    template.resourceCountIs("AWS::ApiGatewayV2::Api", 1);
    
    // Check for custom domain if certificate is provided
    template.hasResourceProperties("AWS::ApiGatewayV2::DomainName", {
      DomainName: "auth.test.com",
    });
  });
});
