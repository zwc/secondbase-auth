import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  AdminGetUserCommand,
  AuthFlowType,
} from "@aws-sdk/client-cognito-identity-provider";
import jwt from "jsonwebtoken";

const client = new CognitoIdentityProviderClient({
  region: process.env.REGION || "eu-north-1",
});

const USER_POOL_ID = process.env.USER_POOL_ID!;
const CLIENT_ID = process.env.CLIENT_ID!;

interface SignupRequest {
  email: string;
  password: string;
  companyId: string;
  role: "Editor" | "Admin" | "Developer" | "Master";
  projects?: string[];
}

interface LoginRequest {
  email: string;
  password: string;
}

interface RefreshTokenRequest {
  refreshToken: string;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  console.log("Event:", JSON.stringify(event, null, 2));

  const path = event.rawPath;
  const method = event.requestContext.http.method;

  try {
    // Route handling
    if (path === "/auth/signup" && method === "POST") {
      return await handleSignup(event);
    } else if (path === "/auth/login" && method === "POST") {
      return await handleLogin(event);
    } else if (path === "/auth/refresh" && method === "POST") {
      return await handleRefresh(event);
    } else if (path === "/auth/user" && method === "GET") {
      return await handleGetUser(event);
    }

    return {
      statusCode: 404,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        error: "Not found",
        message: "Endpoint not found" 
      }),
    };
  } catch (error) {
    console.error("Error:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
    };
  }
};

async function handleSignup(event: any) {
  try {
    const body: SignupRequest = JSON.parse(event.body || "{}");
    const { email, password, companyId, role, projects = [] } = body;

    if (!email || !password || !companyId || !role) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Missing required fields",
        }),
      };
    }

    // Validate role
    const validRoles = ["Editor", "Admin", "Developer", "Master"];
    if (!validRoles.includes(role)) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Invalid role",
          validRoles,
        }),
      };
    }

    // Create user
    const signUpCommand = new SignUpCommand({
      ClientId: CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [
        {
          Name: "email",
          Value: email,
        },
      ],
    });

    const signUpResponse = await client.send(signUpCommand);

    // Set permanent password and verify user
    const setPasswordCommand = new AdminSetUserPasswordCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      Password: password,
      Permanent: true,
    });

    await client.send(setPasswordCommand);

    // Update custom attributes
    const updateAttributesCommand = new AdminUpdateUserAttributesCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      UserAttributes: [
        {
          Name: "custom:companyId",
          Value: companyId,
        },
        {
          Name: "custom:role",
          Value: role,
        },
        {
          Name: "custom:projects",
          Value: JSON.stringify(projects),
        },
        {
          Name: "email_verified",
          Value: "true",
        },
      ],
    });

    await client.send(updateAttributesCommand);

    return {
      statusCode: 201,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: true,
        userId: signUpResponse.UserSub,
        message: "User created successfully",
      }),
    };
  } catch (error: any) {
    console.error("Signup error:", error);
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Signup failed",
        message: error.message,
      }),
    };
  }
}

async function handleLogin(event: any) {
  try {
    const body: LoginRequest = JSON.parse(event.body || "{}");
    const { email, password } = body;

    if (!email || !password) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Missing email or password",
        }),
      };
    }

    const command = new InitiateAuthCommand({
      AuthFlow: AuthFlowType.USER_PASSWORD_AUTH,
      ClientId: CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    });

    const response = await client.send(command);

    if (!response.AuthenticationResult) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Authentication failed",
        }),
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: response.AuthenticationResult.AccessToken,
        idToken: response.AuthenticationResult.IdToken,
        refreshToken: response.AuthenticationResult.RefreshToken,
        expiresIn: response.AuthenticationResult.ExpiresIn,
      }),
    };
  } catch (error: any) {
    console.error("Login error:", error);
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Login failed",
        message: error.message,
      }),
    };
  }
}

async function handleRefresh(event: any) {
  try {
    const body: RefreshTokenRequest = JSON.parse(event.body || "{}");
    const { refreshToken } = body;

    if (!refreshToken) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Missing refresh token",
        }),
      };
    }

    const command = new InitiateAuthCommand({
      AuthFlow: AuthFlowType.REFRESH_TOKEN_AUTH,
      ClientId: CLIENT_ID,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
      },
    });

    const response = await client.send(command);

    if (!response.AuthenticationResult) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Token refresh failed",
        }),
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: response.AuthenticationResult.AccessToken,
        idToken: response.AuthenticationResult.IdToken,
        expiresIn: response.AuthenticationResult.ExpiresIn,
      }),
    };
  } catch (error: any) {
    console.error("Refresh error:", error);
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Token refresh failed",
        message: error.message,
      }),
    };
  }
}

async function handleGetUser(event: any) {
  try {
    const authHeader = event.headers?.authorization || "";
    const token = authHeader.replace("Bearer ", "");

    if (!token) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Missing authorization token",
        }),
      };
    }

    // Decode token to get username (without verification, just for getting username)
    const decoded: any = jwt.decode(token);

    if (!decoded) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Invalid token",
        }),
      };
    }

    // Cognito tokens can have username in different fields
    const username = decoded["cognito:username"] || decoded.username || decoded.email;

    if (!username) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Invalid token - no username found",
        }),
      };
    }

    // Get user from Cognito
    const command = new AdminGetUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: username,
    });

    const response = await client.send(command);

    // Parse user attributes
    const attributes: Record<string, string> = {};
    response.UserAttributes?.forEach((attr) => {
      if (attr.Name && attr.Value) {
        attributes[attr.Name] = attr.Value;
      }
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: response.Username,
        email: attributes.email,
        companyId: attributes["custom:companyId"],
        role: attributes["custom:role"],
        projects: attributes["custom:projects"]
          ? JSON.parse(attributes["custom:projects"])
          : [],
      }),
    };
  } catch (error: any) {
    console.error("Get user error:", error);
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Failed to get user",
        message: error.message,
      }),
    };
  }
}
