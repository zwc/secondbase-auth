# Integration Tests

This directory contains integration tests that validate the deployed authentication API at **auth.zwc.se**.

## Overview

These tests differ from unit tests in that they:
- Test the **actual deployed API** (not mocks)
- Make **real HTTP requests** to auth.zwc.se
- Validate **end-to-end functionality**
- Test **deployed infrastructure** including Cognito, Lambda, and API Gateway

## Running Integration Tests

### Prerequisites

The API must be deployed to auth.zwc.se before running these tests:

```bash
# Deploy the stack first
bun run deploy
```

### Run All Integration Tests

```bash
bun run test:integration
```

### Run with Custom API URL

```bash
API_BASE_URL=https://your-api.example.com bun run test:integration
```

### Run Only Unit Tests

```bash
bun run test
```

### Run All Tests (Unit + Integration)

```bash
bun run test:all
```

## Test Coverage

The integration tests cover:

### Authentication Endpoints
- ✅ POST /auth/signup - User registration
- ✅ POST /auth/login - User authentication
- ✅ POST /auth/refresh - Token refresh
- ✅ GET /auth/user - User profile retrieval

### Validation Tests
- ✅ Required field validation
- ✅ Role validation (Editor, Admin, Developer, Master)
- ✅ Email uniqueness
- ✅ Password requirements
- ✅ Invalid credentials
- ✅ Invalid tokens

### JWT Token Tests
- ✅ Token structure validation
- ✅ Custom claims (companyId, role, projects, scope)
- ✅ Hierarchical scope validation
- ✅ Token refresh functionality

### Error Handling
- ✅ Invalid JSON
- ✅ Missing required fields
- ✅ Unsupported endpoints (404)
- ✅ CORS headers

### Role-Specific Tests
- ✅ Editor role with basic scopes
- ✅ Admin role with hierarchical scopes
- ✅ Developer role with hierarchical scopes

## Test Strategy

Each test run:

1. **Creates unique test users** to avoid conflicts
2. **Uses timestamp-based emails** for uniqueness
3. **Tests the full authentication flow**: signup → login → get user → refresh
4. **Validates JWT token structure and claims**
5. **Cleans up automatically** (Cognito users can be manually cleaned up)

## Example Test Flow

```typescript
// 1. Create a new user
POST /auth/signup
{
  "email": "test-1696464000000@example.com",
  "password": "TestPass123!",
  "companyId": "test-company-1696464000000",
  "role": "Editor",
  "projects": ["project-1"]
}

// 2. Login to get tokens
POST /auth/login
{
  "email": "test-1696464000000@example.com",
  "password": "TestPass123!"
}
// Returns: accessToken, idToken, refreshToken

// 3. Get user profile
GET /auth/user
Headers: Authorization: Bearer <idToken>

// 4. Refresh tokens
POST /auth/refresh
{
  "refreshToken": "<refreshToken>"
}
```

## Debugging Failed Tests

### Check API Availability

```bash
curl https://auth.zwc.se/health
```

### Check DNS Resolution

```bash
nslookup auth.zwc.se
```

### Verify Deployment

```bash
aws cognito-idp list-user-pools --max-results 10
aws apigatewayv2 get-apis
```

### Check Lambda Logs

```bash
aws logs tail /aws/lambda/SecondbaseAuthStack-AuthLambda --follow
```

## CI/CD Integration

These tests can be added to your GitHub Actions workflow:

```yaml
- name: Run Integration Tests
  run: bun run test:integration
  env:
    API_BASE_URL: https://auth.zwc.se
```

## Test Data Cleanup

The tests create users in Cognito. To clean up:

### Manual Cleanup

```bash
# List users
aws cognito-idp list-users \
  --user-pool-id <your-pool-id> \
  --filter "email ^= \"test-\""

# Delete test users
aws cognito-idp admin-delete-user \
  --user-pool-id <your-pool-id> \
  --username <username>
```

### Automated Cleanup Script

You can create a cleanup script:

```typescript
// tests/cleanup.ts
const users = await cognitoClient.listUsers({
  UserPoolId: process.env.USER_POOL_ID,
  Filter: 'email ^= "test-"'
});

for (const user of users.Users || []) {
  await cognitoClient.adminDeleteUser({
    UserPoolId: process.env.USER_POOL_ID,
    Username: user.Username
  });
}
```

## Rate Limits

Be aware of AWS Cognito rate limits:
- 50 requests per second for authentication operations
- Tests are designed to run sequentially to avoid rate limiting

## Cost Considerations

Integration tests against production:
- Create real Cognito users (counted towards MAU)
- Make real API Gateway requests (minimal cost)
- Generate CloudWatch logs (minimal cost)

For development, consider:
- Running tests against a dev/staging environment
- Implementing user cleanup after tests
- Using mock data for high-frequency testing

## Adding New Tests

Follow TDD principles when adding new tests:

1. **Write the test first** (it will fail)
2. **Implement the feature** in the API
3. **Watch the test pass**
4. **Refactor** if needed

Example:

```typescript
test("POST /auth/logout - should invalidate token", async () => {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  expect(response.status).toBe(200);
  
  // Verify token is invalidated
  const userResponse = await fetch(`${API_BASE_URL}/auth/user`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  expect(userResponse.status).toBe(401);
});
```

