# Secondbase Auth

AWS CDK-based authentication service for the Secondbase CMS platform. Uses AWS Cognito for user management and JWT tokens with custom scopes for role-based access control.

## Features

- 🔐 **AWS Cognito Integration**: Secure user authentication and management
- 🎫 **JWT Tokens**: Industry-standard tokens with custom claims
- 👥 **Role-Based Access**: Support for Editor, Admin, Developer, and Master roles
- 🏢 **Multi-Tenant**: Users belong to companies with multiple projects
- 🚀 **API Gateway**: RESTful endpoints for authentication operations
- 🌐 **Custom Domain**: Hosted on auth.zwc.se
- 🧪 **Test-Driven**: Comprehensive test coverage with Bun test
- ⚡ **Built with Bun**: Fast, modern JavaScript runtime

## Architecture

### User Roles & Scopes (Hierarchical)

- **Editor**: Basic content editing (`editor` scope)
- **Developer**: API access + Editor (`developer`, `editor` scopes)
- **Admin**: Company management + Editor (`admin`, `editor` scopes)
- **Master**: Internal superadmin with all permissions (`master`, `admin`, `developer`, `editor` scopes)

### JWT Claims

Each JWT token includes custom claims:
- `companyId`: The company the user belongs to
- `role`: User's role (Editor, Admin, Developer, Master)
- `projects`: Array of project IDs the user can access
- `scope`: Space-separated list of scopes based on role

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) v1.2.23 or later
- AWS Account with appropriate permissions
- AWS CLI configured
- Route53 hosted zone for your domain
- ACM certificate for your domain (in the same region)

### Installation

```bash
bun install
```

### Configuration

Set environment variables:

```bash
export CDK_DEFAULT_ACCOUNT=your-aws-account-id
export CDK_DEFAULT_REGION=eu-north-1
export HOSTED_ZONE_ID=your-hosted-zone-id
export CERTIFICATE_ARN=arn:aws:acm:region:account:certificate/id
```

Or copy and configure:

```bash
cp config.example.ts config.ts
# Edit config.ts with your values
```

### Testing

Run unit tests:

```bash
bun test
```

Run integration tests (requires deployed API):

```bash
bun run test:integration
```

Run all tests (unit + integration):

```bash
bun run test:all
```

Run specific test suites:

```bash
# CDK Stack tests
bun test lib/auth-stack.test.ts

# Lambda tests
bun test lambda/pre-token-generation/index.test.ts
bun test lambda/auth/index.test.ts

# Integration tests against deployed API
bun test tests/integration.test.ts
```

### Test Types

**Unit Tests** (`lib/` and `lambda/`)
- Test individual components in isolation
- Use mocks for external dependencies
- Run fast without network calls
- 15 tests covering CDK stack and Lambda functions

**Integration Tests** (`tests/`)
- Test the deployed API at auth.zwc.se
- Make real HTTP requests
- Validate end-to-end functionality
- 20+ tests covering all endpoints and error cases

See `tests/README.md` for detailed integration test documentation.

### Development

Synthesize CDK template:

```bash
bun run synth
```

View differences before deployment:

```bash
bun run diff
```

Deploy to AWS:

```bash
bun run deploy
```

## API Endpoints

### POST /auth/signup

Create a new user account.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "companyId": "company-123",
  "role": "Editor",
  "projects": ["project-1", "project-2"]
}
```

**Response:**
```json
{
  "success": true,
  "userId": "uuid",
  "message": "User created successfully"
}
```

### POST /auth/login

Authenticate and receive JWT tokens.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGc...",
  "idToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc...",
  "expiresIn": 3600
}
```

### POST /auth/refresh

Refresh access token using refresh token.

**Request:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGc...",
  "idToken": "eyJhbGc...",
  "expiresIn": 3600
}
```

### GET /auth/user

Get current user information.

**Headers:**
```
Authorization: Bearer <access-token>
```

**Response:**
```json
{
  "username": "user@example.com",
  "email": "user@example.com",
  "companyId": "company-123",
  "role": "Editor",
  "projects": ["project-1", "project-2"]
}
```

## CI/CD

The project uses GitHub Actions for automated testing and deployment.

### Workflow

1. **Test**: Runs on every push and PR
2. **Synth**: Synthesizes CDK template after tests pass
3. **Deploy**: Deploys to AWS on push to `main` branch

### Required GitHub Secrets

- `AWS_ACCOUNT_ID`: Your AWS account ID
- `AWS_DEPLOY_ROLE_ARN`: IAM role ARN for deployment (using OIDC)
- `HOSTED_ZONE_ID`: Route53 hosted zone ID
- `CERTIFICATE_ARN`: ACM certificate ARN

## Project Structure

```
.
├── app.ts                          # CDK app entry point
├── cdk.json                        # CDK configuration
├── lib/
│   ├── auth-stack.ts              # Main CDK stack
│   └── auth-stack.test.ts         # Stack tests
├── lambda/
│   ├── pre-token-generation/      # Pre-token Lambda trigger
│   │   ├── index.ts
│   │   └── index.test.ts
│   └── auth/                      # Auth API Lambda
│       ├── index.ts
│       └── index.test.ts
├── tests/
│   ├── integration.test.ts        # Integration tests
│   └── README.md                  # Integration test docs
├── .github/
│   └── workflows/
│       └── deploy.yml             # GitHub Actions workflow
└── package.json
```

## Development Principles

This project follows **Test-Driven Development (TDD)**:

1. ✅ Write a failing test
2. ✅ Write minimal code to make it pass
3. ✅ Refactor while keeping tests green

All features have comprehensive test coverage.

## Security Considerations

- User passwords are managed by AWS Cognito with strong password policies
- JWT tokens expire after 1 hour
- Refresh tokens are valid for 30 days
- All API endpoints support CORS with configurable origins
- Pre-token generation Lambda adds custom claims securely
- IAM roles follow principle of least privilege

## Cost Estimation

- **Cognito**: ~$0.0055 per MAU (Monthly Active User)
- **Lambda**: Free tier covers most usage
- **API Gateway**: ~$1.00 per million requests
- **Route53**: ~$0.50 per hosted zone per month

Estimated monthly cost for 1000 users: **~$10-15**

## Support

For issues and questions, please open an issue on GitHub.

## License

Private - All rights reserved
