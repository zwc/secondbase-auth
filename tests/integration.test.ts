import { test, expect, describe, beforeAll } from "bun:test";

const API_BASE_URL = process.env.API_BASE_URL || "https://auth.zwc.se";

// Test data
const testUser = {
  email: `test-${Date.now()}@example.com`,
  password: "TestPass123!",
  companyId: "test-company-" + Date.now(),
  role: "Editor" as const,
  projects: ["project-1", "project-2"],
};

let accessToken: string;
let idToken: string;
let refreshToken: string;
let userId: string;

describe("Integration Tests - auth.zwc.se", () => {
  test("API should be reachable", async () => {
    // Simple health check - try to hit a non-existent endpoint
    // Should return 404, not connection error
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
    }).catch(() => null);

    expect(response).not.toBeNull();
  });

  test("POST /auth/signup - should create a new user", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(testUser),
    });

    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.success).toBe(true);
    expect(data.userId).toBeDefined();
    expect(typeof data.userId).toBe("string");
    expect(data.message).toBe("User created successfully");

    userId = data.userId;
  });

  test("POST /auth/signup - should reject duplicate email", async () => {
    // Try to create the same user again
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(testUser),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  test("POST /auth/signup - should validate required fields", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "incomplete@example.com",
        // Missing password, companyId, role
      }),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Missing required fields");
  });

  test("POST /auth/signup - should validate role", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: `invalid-role-${Date.now()}@example.com`,
        password: "TestPass123!",
        companyId: "test-company",
        role: "InvalidRole", // Invalid role
        projects: [],
      }),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Invalid role");
    expect(data.validRoles).toContain("Editor");
    expect(data.validRoles).toContain("Admin");
    expect(data.validRoles).toContain("Developer");
    expect(data.validRoles).toContain("Master");
  });

  test("POST /auth/login - should authenticate user and return tokens", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: testUser.email,
        password: testUser.password,
      }),
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.accessToken).toBeDefined();
    expect(data.idToken).toBeDefined();
    expect(data.refreshToken).toBeDefined();
    expect(data.expiresIn).toBe(3600); // 1 hour

    // Verify tokens are JWT format
    expect(data.accessToken.split(".").length).toBe(3);
    expect(data.idToken.split(".").length).toBe(3);

    // Store tokens for later tests
    accessToken = data.accessToken;
    idToken = data.idToken;
    refreshToken = data.refreshToken;
  });

  test("POST /auth/login - should reject invalid credentials", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: testUser.email,
        password: "WrongPassword123!",
      }),
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Login failed");
  });

  test("POST /auth/login - should reject missing fields", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: testUser.email,
        // Missing password
      }),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Missing email or password");
  });

  test("JWT tokens should contain custom claims", () => {
    // Decode the ID token (without verification, just to check claims)
    const [, payloadBase64] = idToken.split(".");
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64").toString()
    );

    // Check custom claims
    expect(payload.companyId).toBe(testUser.companyId);
    expect(payload.role).toBe(testUser.role);
    expect(payload.scope).toBe("editor"); // Editor role has 'editor' scope
    expect(payload.projects).toBeDefined();

    // Parse projects if it's a string
    const projects =
      typeof payload.projects === "string"
        ? JSON.parse(payload.projects)
        : payload.projects;
    expect(projects).toEqual(testUser.projects);
  });

  test("GET /auth/user - should return user profile with valid token", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.email).toBe(testUser.email);
    expect(data.companyId).toBe(testUser.companyId);
    expect(data.role).toBe(testUser.role);
    expect(data.projects).toEqual(testUser.projects);
    expect(data.username).toBeDefined();
  });

  test("GET /auth/user - should reject request without token", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/user`, {
      method: "GET",
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Missing authorization token");
  });

  test("GET /auth/user - should reject invalid token", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/user`, {
      method: "GET",
      headers: {
        Authorization: "Bearer invalid.token.here",
      },
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  test("POST /auth/refresh - should refresh tokens", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refreshToken: refreshToken,
      }),
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.accessToken).toBeDefined();
    expect(data.idToken).toBeDefined();
    expect(data.expiresIn).toBe(3600);

    // Verify new tokens are different from original
    expect(data.accessToken).not.toBe(accessToken);
    expect(data.idToken).not.toBe(idToken);

    // Update tokens
    accessToken = data.accessToken;
    idToken = data.idToken;
  });

  test("POST /auth/refresh - should reject invalid refresh token", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refreshToken: "invalid.refresh.token",
      }),
    });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Token refresh failed");
  });

  test("POST /auth/refresh - should reject missing refresh token", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Missing refresh token");
  });

  test("Refreshed token should still work for authenticated requests", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.email).toBe(testUser.email);
  });
});

describe("Integration Tests - Role-specific functionality", () => {
  test("Admin role should have hierarchical scopes", async () => {
    const adminUser = {
      email: `admin-${Date.now()}@example.com`,
      password: "AdminPass123!",
      companyId: "admin-company-" + Date.now(),
      role: "Admin" as const,
      projects: [],
    };

    // Create admin user
    const signupResponse = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(adminUser),
    });

    expect(signupResponse.status).toBe(201);

    // Login
    const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: adminUser.email,
        password: adminUser.password,
      }),
    });

    const loginData = await loginResponse.json();
    expect(loginResponse.status).toBe(200);

    // Check scopes in token
    const [, payloadBase64] = loginData.idToken.split(".");
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64").toString()
    );

    expect(payload.role).toBe("Admin");
    expect(payload.scope).toBe("admin editor");
  });

  test("Developer role should have hierarchical scopes", async () => {
    const devUser = {
      email: `dev-${Date.now()}@example.com`,
      password: "DevPass123!",
      companyId: "dev-company-" + Date.now(),
      role: "Developer" as const,
      projects: [],
    };

    // Create developer user
    const signupResponse = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(devUser),
    });

    expect(signupResponse.status).toBe(201);

    // Login
    const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: devUser.email,
        password: devUser.password,
      }),
    });

    const loginData = await loginResponse.json();
    expect(loginResponse.status).toBe(200);

    // Check scopes in token
    const [, payloadBase64] = loginData.idToken.split(".");
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64").toString()
    );

    expect(payload.role).toBe("Developer");
    expect(payload.scope).toBe("developer editor");
  });
});

describe("Integration Tests - Error handling", () => {
  test("Invalid JSON should return 400", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "invalid json{",
    });

    expect(response.status).toBe(400);
  });

  test("Unsupported endpoint should return 404", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/nonexistent`, {
      method: "GET",
    });

    expect(response.status).toBe(404);
    const data = await response.json();
    // API Gateway returns "message" field for 404s (before reaching Lambda)
    expect(data.message).toBe("Not Found");
  });

  test("CORS headers should be present", async () => {
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: "OPTIONS",
    });

    // Check for CORS headers
    const corsHeader = response.headers.get("access-control-allow-origin");
    expect(corsHeader).toBeDefined();
  });
});

