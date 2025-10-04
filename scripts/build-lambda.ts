#!/usr/bin/env bun

/**
 * Build Lambda functions with esbuild
 * Bundles all dependencies into a single file for each Lambda
 */

import { build } from "esbuild";
import { rmSync, mkdirSync } from "fs";
import { join } from "path";

const lambdas = [
  {
    name: "auth",
    entry: "lambda/auth/index.ts",
    outdir: "lambda/auth/dist",
  },
  {
    name: "pre-token-generation",
    entry: "lambda/pre-token-generation/index.ts",
    outdir: "lambda/pre-token-generation/dist",
  },
];

console.log("🔨 Building Lambda functions...\n");

for (const lambda of lambdas) {
  console.log(`Building ${lambda.name}...`);
  
  // Clean output directory
  try {
    rmSync(lambda.outdir, { recursive: true, force: true });
  } catch {}
  
  mkdirSync(lambda.outdir, { recursive: true });
  
  // Bundle with esbuild
  await build({
    entryPoints: [lambda.entry],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs", // CommonJS for Lambda
    outdir: lambda.outdir,
    external: [
      // Don't bundle AWS SDK - it's available in Lambda runtime
      // Actually, let's bundle it to ensure correct version
    ],
    minify: false, // Keep readable for debugging
    sourcemap: true,
  });
  
  console.log(`✅ Built ${lambda.name}\n`);
}

console.log("🎉 All Lambda functions built successfully!");
