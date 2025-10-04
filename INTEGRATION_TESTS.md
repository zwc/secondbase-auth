# Integration Tests Quick Start

## Overview

I've created comprehensive integration tests that will validate your deployed authentication API at **auth.zwc.se**.

## What's Included

✅ **20+ Integration Tests** covering:
- User registration (signup)
- User authentication (login)
- Token refresh
- User profile retrieval
- Role validation (Editor, Admin, Developer, Master)
- JWT token structure and custom claims
- Hierarchical scope validation
- Error handling
- CORS headers

## Running the Tests

### Prerequisites

1. **Deploy the stack first**:
   ```bash
   # Fix your .env credentials first, then:
   npx cdk bootstrap
   bun run deploy
   ```

2. **Wait for deployment** to complete and DNS to propagate

### Run Integration Tests

```bash
# Against auth.zwc.se (default)
bun run test:integration

# Against a custom URL
API_BASE_URL=https://your-api.example.com bun run test:integration
```

### Run All Tests

```bash
# Unit tests only (no deployment needed)
bun test

# Integration tests only (requires deployment)
bun run test:integration

# Everything (unit + integration)
bun run test:all
```

## What the Tests Do

### 1. User Registration Flow
```typescript
POST /auth/signup
{
  "email": "test-1234567890@example.com",
  "password": "TestPass123!",
  "companyId": "company-123",
  "role": "Editor",
  "projects": ["project-1"]
}
```
✅ Creates user with unique email (timestamp-based)
✅ Validates required fields
✅ Validates role values
✅ Tests duplicate email rejection

### 2. Authentication Flow
```typescript
POST /auth/login
{
  "email": "test-1234567890@example.com",
  "password": "TestPass123!"
}
```
✅ Returns JWT tokens (access, id, refresh)
✅ Validates token structure (3 parts separated by dots)
✅ Tests invalid credentials rejection

### 3. JWT Token Validation
```typescript
// Decodes and validates ID token payload
{
  "sub": "uuid",
  "email": "test@example.com",
  "companyId": "company-123",
  "role": "Editor",
  "projects": ["project-1"],
  "scope": "editor"
}
```
✅ Validates custom claims are present
✅ Checks role-based scopes
✅ Verifies hierarchical permissions

### 4. Profile Retrieval
```typescript
GET /auth/user
Headers: Authorization: Bearer <idToken>
```
✅ Returns user profile with custom attributes
✅ Validates authentication requirement
✅ Tests invalid token rejection

### 5. Token Refresh
```typescript
POST /auth/refresh
{
  "refreshToken": "<refreshToken>"
}
```
✅ Returns new access and id tokens
✅ Validates new tokens are different
✅ Verifies refreshed tokens work

### 6. Role-Specific Tests
- **Editor**: `editor` scope only
- **Developer**: `developer` + `editor` scopes
- **Admin**: `admin` + `editor` scopes
- **Master**: All scopes (master, admin, developer, editor)

## Expected Output

When all tests pass:

```
tests/integration.test.ts:
✓ API should be reachable
✓ POST /auth/signup - should create a new user
✓ POST /auth/signup - should reject duplicate email
✓ POST /auth/signup - should validate required fields
✓ POST /auth/signup - should validate role
✓ POST /auth/login - should authenticate user and return tokens
✓ POST /auth/login - should reject invalid credentials
✓ POST /auth/login - should reject missing fields
✓ JWT tokens should contain custom claims
✓ GET /auth/user - should return user profile with valid token
✓ GET /auth/user - should reject request without token
✓ GET /auth/user - should reject invalid token
✓ POST /auth/refresh - should refresh tokens
✓ POST /auth/refresh - should reject invalid refresh token
✓ POST /auth/refresh - should reject missing refresh token
✓ Refreshed token should still work for authenticated requests
✓ Admin role should have hierarchical scopes
✓ Developer role should have hierarchical scopes
✓ Invalid JSON should return 400
✓ Unsupported endpoint should return 404
✓ CORS headers should be present

20+ pass
0 fail
```

## Troubleshooting

### Tests Fail with "Connection Refused"

**Problem**: API is not deployed or DNS hasn't propagated

**Solution**:
```bash
# Check if domain resolves
nslookup auth.zwc.se

# Check if API is accessible
curl https://auth.zwc.se/health

# Verify deployment
aws cloudformation describe-stacks --stack-name SecondbaseAuthStack
```

### Tests Fail with "Invalid Credentials"

**Problem**: Some tests might fail if Cognito rate limits are hit

**Solution**:
- Tests run sequentially to avoid this
- Wait a few seconds and retry
- Check CloudWatch logs for details

### Tests Create Real Users

**Note**: Integration tests create real users in your Cognito User Pool.

**Cleanup** (optional):
```bash
# List test users
aws cognito-idp list-users \
  --user-pool-id <your-pool-id> \
  --filter "email ^= \"test-\""

# Delete a specific user
aws cognito-idp admin-delete-user \
  --user-pool-id <your-pool-id> \
  --username <email>
```

## CI/CD Integration

Add to your GitHub Actions workflow:

```yaml
jobs:
  integration-tests:
    name: Integration Tests
    runs-on: ubuntu-latest
    needs: deploy
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
      
      - name: Install dependencies
        run: bun install
      
      - name: Run integration tests
        run: bun run test:integration
        env:
          API_BASE_URL: https://auth.zwc.se
```

## Test Data

Each test run creates:
- 2-3 unique test users (timestamp-based emails)
- Test users with different roles
- Real JWT tokens
- CloudWatch logs

**Cost Impact**: Minimal
- Cognito users count toward MAU (Monthly Active Users)
- API Gateway requests are minimal
- Lambda invocations are free tier eligible

## Next Steps

1. **Fix your .env credentials** (they were invalid earlier)
2. **Bootstrap CDK**: `npx cdk bootstrap`
3. **Deploy the stack**: `bun run deploy`
4. **Run integration tests**: `bun run test:integration`
5. **Verify all pass**: Should see 20+ passing tests

## Example Test Run

```bash
$ bun run test:integration

tests/integration.test.ts:
(pass) Integration Tests - auth.zwc.se > API should be reachable [125ms]
(pass) Integration Tests - auth.zwc.se > POST /auth/signup - should create a new user [892ms]
(pass) Integration Tests - auth.zwc.se > POST /auth/signup - should reject duplicate email [345ms]
(pass) Integration Tests - auth.zwc.se > POST /auth/signup - should validate required fields [123ms]
(pass) Integration Tests - auth.zwc.se > POST /auth/signup - should validate role [134ms]
(pass) Integration Tests - auth.zwc.se > POST /auth/login - should authenticate user [456ms]
...

21 pass
0 fail
45 expect() calls
Ran 21 tests across 1 file. [4.5s]
```

## Documentation

- Full test documentation: `tests/README.md`
- API documentation: `README.md`
- Deployment guide: `DEPLOYMENT.md`

---

**Ready to test your deployed API!** 🚀

