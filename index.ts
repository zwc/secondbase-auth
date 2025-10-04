/**
 * Secondbase Auth - Main entry point
 * 
 * This file is kept for compatibility but the actual CDK app is in app.ts
 * To deploy the stack, run: bun run app.ts
 */

export * from "./lib/auth-stack";
export * from "./lambda/auth/index";
export * from "./lambda/pre-token-generation/index";