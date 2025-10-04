import { Stack, StackProps, Duration, CfnOutput, RemovalPolicy } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigatewayv2";
import * as apigatewayIntegrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as route53Targets from "aws-cdk-lib/aws-route53-targets";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as iam from "aws-cdk-lib/aws-iam";
import { BundlingOptions } from "aws-cdk-lib/aws-lambda-nodejs";

export interface SecondbaseAuthStackProps extends StackProps {
  domain: string;
  hostedZoneId?: string;
  certificateArn?: string;
}

export class SecondbaseAuthStack extends Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly httpApi: apigateway.HttpApi;

  constructor(scope: Construct, id: string, props: SecondbaseAuthStackProps) {
    super(scope, id, props);

    // Create User Pool with custom attributes
    this.userPool = new cognito.UserPool(this, "UserPool", {
      userPoolName: "secondbase-cms-users",
      selfSignUpEnabled: true,
      signInAliases: {
        email: true,
      },
      autoVerify: {
        email: true,
      },
      standardAttributes: {
        email: {
          required: true,
          mutable: false,
        },
      },
      customAttributes: {
        companyId: new cognito.StringAttribute({ mutable: true }),
        role: new cognito.StringAttribute({ mutable: true }),
        projects: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: RemovalPolicy.DESTROY, // Change to RETAIN for production
    });

    // Create Resource Server with custom scopes
    const resourceServer = this.userPool.addResourceServer("ResourceServer", {
      identifier: "secondbase-cms",
      userPoolResourceServerName: "Secondbase CMS API",
      scopes: [
        {
          scopeName: "editor",
          scopeDescription: "Editor access to content",
        },
        {
          scopeName: "admin",
          scopeDescription: "Admin access to company settings",
        },
        {
          scopeName: "developer",
          scopeDescription: "Developer access to API and integrations",
        },
        {
          scopeName: "master",
          scopeDescription: "Master access for internal superadmin",
        },
      ],
    });

    // Create Pre Token Generation Lambda
    const preTokenGenerationLambda = new lambda.Function(
      this,
      "PreTokenGenerationLambda",
      {
        runtime: lambda.Runtime.NODEJS_20_X,
        handler: "index.handler",
        code: lambda.Code.fromAsset("lambda/pre-token-generation/dist"),
        timeout: Duration.seconds(10),
      }
    );

    // Add Lambda trigger to User Pool
    this.userPool.addTrigger(
      cognito.UserPoolOperation.PRE_TOKEN_GENERATION,
      preTokenGenerationLambda
    );

    // Grant permissions to Lambda to access User Pool (after trigger is added)
    // Using wildcard to avoid circular dependency
    preTokenGenerationLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          "cognito-idp:AdminGetUser",
          "cognito-idp:AdminListGroupsForUser",
        ],
        resources: [
          `arn:aws:cognito-idp:${this.region}:${this.account}:userpool/*`,
        ],
      })
    );

    // Create User Pool Client
    this.userPoolClient = this.userPool.addClient("UserPoolClient", {
      authFlows: {
        userPassword: true,
        userSrp: true,
        custom: false,
        adminUserPassword: false,
      },
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
          implicitCodeGrant: true,
        },
        scopes: [
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.PROFILE,
          cognito.OAuthScope.resourceServer(resourceServer, {
            scopeName: "editor",
            scopeDescription: "Editor access",
          }),
          cognito.OAuthScope.resourceServer(resourceServer, {
            scopeName: "admin",
            scopeDescription: "Admin access",
          }),
          cognito.OAuthScope.resourceServer(resourceServer, {
            scopeName: "developer",
            scopeDescription: "Developer access",
          }),
          cognito.OAuthScope.resourceServer(resourceServer, {
            scopeName: "master",
            scopeDescription: "Master access",
          }),
        ],
      },
      generateSecret: false,
      refreshTokenValidity: Duration.days(30),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });

    // Create Auth Lambda functions
    const authLambda = new lambda.Function(this, "AuthLambda", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("lambda/auth/dist"),
      environment: {
        USER_POOL_ID: this.userPool.userPoolId,
        CLIENT_ID: this.userPoolClient.userPoolClientId,
        REGION: this.region,
      },
      timeout: Duration.seconds(30),
    });

    // Grant permissions to auth Lambda
    authLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          "cognito-idp:AdminCreateUser",
          "cognito-idp:AdminSetUserPassword",
          "cognito-idp:AdminUpdateUserAttributes",
          "cognito-idp:AdminGetUser",
          "cognito-idp:ListUsers",
          "cognito-idp:InitiateAuth",
          "cognito-idp:AdminInitiateAuth",
          "cognito-idp:AdminRespondToAuthChallenge",
        ],
        resources: [this.userPool.userPoolArn],
      })
    );

    // Create HTTP API Gateway
    this.httpApi = new apigateway.HttpApi(this, "HttpApi", {
      apiName: "secondbase-auth-api",
      description: "Secondbase Authentication API",
      corsPreflight: {
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: [
          apigateway.CorsHttpMethod.GET,
          apigateway.CorsHttpMethod.POST,
          apigateway.CorsHttpMethod.OPTIONS,
        ],
        allowOrigins: ["*"], // Configure this based on your frontend domains
        maxAge: Duration.days(1),
      },
    });

    // Add Lambda integration
    const authIntegration = new apigatewayIntegrations.HttpLambdaIntegration(
      "AuthIntegration",
      authLambda
    );

    // Add routes
    this.httpApi.addRoutes({
      path: "/auth/signup",
      methods: [apigateway.HttpMethod.POST],
      integration: authIntegration,
    });

    this.httpApi.addRoutes({
      path: "/auth/login",
      methods: [apigateway.HttpMethod.POST],
      integration: authIntegration,
    });

    this.httpApi.addRoutes({
      path: "/auth/refresh",
      methods: [apigateway.HttpMethod.POST],
      integration: authIntegration,
    });

    this.httpApi.addRoutes({
      path: "/auth/user",
      methods: [apigateway.HttpMethod.GET],
      integration: authIntegration,
    });

    // Setup custom domain if certificate is provided
    if (props.certificateArn && props.hostedZoneId) {
      const certificate = acm.Certificate.fromCertificateArn(
        this,
        "Certificate",
        props.certificateArn
      );

      const domainName = new apigateway.DomainName(this, "DomainName", {
        domainName: props.domain,
        certificate: certificate,
      });

      new apigateway.ApiMapping(this, "ApiMapping", {
        api: this.httpApi,
        domainName: domainName,
      });

      // Add Route53 record
      const hostedZone = route53.HostedZone.fromHostedZoneAttributes(
        this,
        "HostedZone",
        {
          hostedZoneId: props.hostedZoneId,
          zoneName: props.domain.split(".").slice(-2).join("."),
        }
      );

      new route53.ARecord(this, "ApiAliasRecord", {
        zone: hostedZone,
        recordName: props.domain,
        target: route53.RecordTarget.fromAlias(
          new route53Targets.ApiGatewayv2DomainProperties(
            domainName.regionalDomainName,
            domainName.regionalHostedZoneId
          )
        ),
      });
    }

    // Outputs
    new CfnOutput(this, "UserPoolId", {
      value: this.userPool.userPoolId,
      description: "User Pool ID",
    });

    new CfnOutput(this, "UserPoolClientId", {
      value: this.userPoolClient.userPoolClientId,
      description: "User Pool Client ID",
    });

    new CfnOutput(this, "ApiUrl", {
      value: this.httpApi.apiEndpoint,
      description: "API Gateway URL",
    });

    if (props.certificateArn) {
      new CfnOutput(this, "CustomDomain", {
        value: `https://${props.domain}`,
        description: "Custom Domain URL",
      });
    }
  }
}