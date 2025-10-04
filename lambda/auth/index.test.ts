import { test, expect, describe, mock, beforeEach } from "bun:test";
import type { APIGatewayProxyEventV2, Context } from "aws-lambda";

// Mock AWS Cognito client
const mockSend = mock(() => Promise.resolve());

// Mock JWT
mock.module("jsonwebtoken", () => ({
  default: {
    decode: (token: string) => ({
      username: "test-user",
      sub: "test-sub-123",
    }),
  },
}));

mock.module("@aws-sdk/client-cognito-identity-provider", () => ({
  CognitoIdentityProviderClient: class {
    send = mockSend;
  },
  InitiateAuthCommand: class {
    constructor(public input: any) {}
  },
  SignUpCommand: class {
    constructor(public input: any) {}
  },
  AdminSetUserPasswordCommand: class {
    constructor(public input: any) {}
  },
  AdminUpdateUserAttributesCommand: class {
    constructor(public input: any) {}
  },
  AdminGetUserCommand: class {
    constructor(public input: any) {}
  },
  AuthFlowType: {
    USER_PASSWORD_AUTH: "USER_PASSWORD_AUTH",
    REFRESH_TOKEN_AUTH: "REFRESH_TOKEN_AUTH",
  },
}));

// Import handler after mocking
const { handler } = await import("./index");

describe("Auth Lambda", () => {
  const mockContext: Context = {
    callbackWaitsForEmptyEventLoop: false,
    functionName: "test",
    functionVersion: "1",
    invokedFunctionArn: "arn",
    memoryLimitInMB: "128",
    awsRequestId: "test-request-id",
    logGroupName: "test",
    logStreamName: "test",
    getRemainingTimeInMillis: () => 1000,
    done: () => {},
    fail: () => {},
    succeed: () => {},
  };

  test("handles signup request", async () => {
    mockSend
      .mockResolvedValueOnce({
        UserSub: "test-user-123",
        CodeDeliveryDetails: {
          Destination: "t***@example.com",
          DeliveryMedium: "EMAIL",
          AttributeName: "email",
        },
      })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    const event: APIGatewayProxyEventV2 = {
      version: "2.0",
      routeKey: "POST /auth/signup",
      rawPath: "/auth/signup",
      rawQueryString: "",
      headers: {},
      requestContext: {
        accountId: "123456789012",
        apiId: "test-api",
        domainName: "test.execute-api.eu-north-1.amazonaws.com",
        domainPrefix: "test",
        http: {
          method: "POST",
          path: "/auth/signup",
          protocol: "HTTP/1.1",
          sourceIp: "127.0.0.1",
          userAgent: "test",
        },
        requestId: "test-request",
        routeKey: "POST /auth/signup",
        stage: "$default",
        time: "01/Jan/2025:00:00:00 +0000",
        timeEpoch: 1704067200000,
      },
      body: JSON.stringify({
        email: "test@example.com",
        password: "TestPass123!",
        companyId: "company-123",
        role: "Editor",
        projects: ["project-1"],
      }),
      isBase64Encoded: false,
    };

    const result = await handler(event, mockContext);

    expect(result.statusCode).toBe(201);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.userId).toBe("test-user-123");
  });

  test("handles login request", async () => {
    mockSend.mockResolvedValueOnce({
      AuthenticationResult: {
        AccessToken: "access-token-123",
        IdToken: "id-token-123",
        RefreshToken: "refresh-token-123",
        ExpiresIn: 3600,
        TokenType: "Bearer",
      },
    });

    const event: APIGatewayProxyEventV2 = {
      version: "2.0",
      routeKey: "POST /auth/login",
      rawPath: "/auth/login",
      rawQueryString: "",
      headers: {},
      requestContext: {
        accountId: "123456789012",
        apiId: "test-api",
        domainName: "test.execute-api.eu-north-1.amazonaws.com",
        domainPrefix: "test",
        http: {
          method: "POST",
          path: "/auth/login",
          protocol: "HTTP/1.1",
          sourceIp: "127.0.0.1",
          userAgent: "test",
        },
        requestId: "test-request",
        routeKey: "POST /auth/login",
        stage: "$default",
        time: "01/Jan/2025:00:00:00 +0000",
        timeEpoch: 1704067200000,
      },
      body: JSON.stringify({
        email: "test@example.com",
        password: "TestPass123!",
      }),
      isBase64Encoded: false,
    };

    const result = await handler(event, mockContext);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.accessToken).toBe("access-token-123");
    expect(body.idToken).toBe("id-token-123");
    expect(body.refreshToken).toBe("refresh-token-123");
  });

  test("handles refresh token request", async () => {
    mockSend.mockResolvedValueOnce({
      AuthenticationResult: {
        AccessToken: "new-access-token-456",
        IdToken: "new-id-token-456",
        ExpiresIn: 3600,
        TokenType: "Bearer",
      },
    });

    const event: APIGatewayProxyEventV2 = {
      version: "2.0",
      routeKey: "POST /auth/refresh",
      rawPath: "/auth/refresh",
      rawQueryString: "",
      headers: {},
      requestContext: {
        accountId: "123456789012",
        apiId: "test-api",
        domainName: "test.execute-api.eu-north-1.amazonaws.com",
        domainPrefix: "test",
        http: {
          method: "POST",
          path: "/auth/refresh",
          protocol: "HTTP/1.1",
          sourceIp: "127.0.0.1",
          userAgent: "test",
        },
        requestId: "test-request",
        routeKey: "POST /auth/refresh",
        stage: "$default",
        time: "01/Jan/2025:00:00:00 +0000",
        timeEpoch: 1704067200000,
      },
      body: JSON.stringify({
        refreshToken: "refresh-token-123",
      }),
      isBase64Encoded: false,
    };

    const result = await handler(event, mockContext);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.accessToken).toBe("new-access-token-456");
    expect(body.idToken).toBe("new-id-token-456");
  });

  test("handles get user request", async () => {
    mockSend.mockResolvedValueOnce({
      Username: "test-user",
      UserAttributes: [
        { Name: "sub", Value: "test-sub-123" },
        { Name: "email", Value: "test@example.com" },
        { Name: "custom:companyId", Value: "company-123" },
        { Name: "custom:role", Value: "Editor" },
        { Name: "custom:projects", Value: '["project-1"]' },
      ],
    });

    const event: APIGatewayProxyEventV2 = {
      version: "2.0",
      routeKey: "GET /auth/user",
      rawPath: "/auth/user",
      rawQueryString: "",
      headers: {
        authorization: "Bearer valid-token",
      },
      requestContext: {
        accountId: "123456789012",
        apiId: "test-api",
        domainName: "test.execute-api.eu-north-1.amazonaws.com",
        domainPrefix: "test",
        http: {
          method: "GET",
          path: "/auth/user",
          protocol: "HTTP/1.1",
          sourceIp: "127.0.0.1",
          userAgent: "test",
        },
        requestId: "test-request",
        routeKey: "GET /auth/user",
        stage: "$default",
        time: "01/Jan/2025:00:00:00 +0000",
        timeEpoch: 1704067200000,
      },
      isBase64Encoded: false,
    };

    const result = await handler(event, mockContext);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.email).toBe("test@example.com");
    expect(body.companyId).toBe("company-123");
    expect(body.role).toBe("Editor");
  });

  test("returns 400 for invalid request", async () => {
    const event: APIGatewayProxyEventV2 = {
      version: "2.0",
      routeKey: "POST /auth/signup",
      rawPath: "/auth/signup",
      rawQueryString: "",
      headers: {},
      requestContext: {
        accountId: "123456789012",
        apiId: "test-api",
        domainName: "test.execute-api.eu-north-1.amazonaws.com",
        domainPrefix: "test",
        http: {
          method: "POST",
          path: "/auth/signup",
          protocol: "HTTP/1.1",
          sourceIp: "127.0.0.1",
          userAgent: "test",
        },
        requestId: "test-request",
        routeKey: "POST /auth/signup",
        stage: "$default",
        time: "01/Jan/2025:00:00:00 +0000",
        timeEpoch: 1704067200000,
      },
      body: "invalid json",
      isBase64Encoded: false,
    };

    const result = await handler(event, mockContext);

    expect(result.statusCode).toBe(400);
  });
});
