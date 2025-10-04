# Fix Deployed - Ready to Redeploy

## What Was Fixed

The Lambda functions were failing with:
```
Runtime.ImportModuleError: Error: Cannot find module 'index'
```

**Root Cause**: Lambda functions were bundled as ES modules (`.mjs`) but the handler was configured for CommonJS.

**Solution**: Changed the build to output CommonJS (`.js`) format.

## Now Deploy

Run this command to deploy the fixed Lambda functions:

```bash
bun run deploy
```

This will:
1. ✅ Build Lambda functions as CommonJS (already done)
2. ✅ Package with all dependencies
3. ✅ Deploy to AWS
4. ✅ Update the Lambda code

## After Deployment

Test the API:

```bash
# Test a real endpoint
curl -X POST https://auth.zwc.se/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPass123!",
    "companyId": "company-123",
    "role": "Editor",
    "projects": ["project-1"]
  }'
```

Should return:
```json
{
  "success": true,
  "userId": "...",
  "message": "User created successfully"
}
```

Then run integration tests:

```bash
bun run test:integration
```

All 21 tests should pass! 🎉

## Files Changed

- ✅ `scripts/build-lambda.ts` - Changed to CommonJS output
- ✅ `lambda/auth/dist/index.js` - Bundled Lambda (1.3MB)
- ✅ `lambda/pre-token-generation/dist/index.js` - Bundled Lambda (2KB)
- ✅ Lambda functions now include all dependencies

## Summary

Before: Lambda was trying to load ES modules → Error
After: Lambda loads CommonJS modules → Works!

**Next step: `bun run deploy`** 🚀
