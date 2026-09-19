import type {
  IDiagnosticianProvider,
  IHintProvider,
  ICodeHealthProvider,
} from "./provider.interface";
import { MockDiagnosticianProvider } from "./mock-provider";
import { GeminiDiagnosticianProvider } from "./gemini-provider";
import { MockHintProvider } from "./mock-hint-provider";
import { GeminiHintProvider } from "./gemini-hint-provider";
import { MockHealthProvider } from "./mock-health-provider";
import { GeminiHealthProvider } from "./gemini-health-provider";

export * from "./provider.interface";
export * from "./prompts";
export * from "./mock-provider";
export * from "./gemini-provider";
export * from "./mock-hint-provider";
export * from "./gemini-hint-provider";
export * from "./mock-health-provider";
export * from "./gemini-health-provider";

/**
 * Factory creating the active AI Diagnostician provider based on environment configuration.
 * Returns Gemini provider if valid credentials exist, or deterministic Mock provider for dev/testing.
 */
export function createDiagnosticianProvider(): IDiagnosticianProvider {
  const geminiProvider = new GeminiDiagnosticianProvider();
  if (geminiProvider.isConfigured()) {
    return geminiProvider;
  }
  return new MockDiagnosticianProvider();
}

/**
 * Factory creating the active AI Progressive Hint provider based on environment configuration.
 * Returns Gemini provider if valid credentials exist, or deterministic Mock provider for dev/testing.
 */
export function createHintProvider(): IHintProvider {
  const geminiProvider = new GeminiHintProvider();
  if (geminiProvider.isConfigured()) {
    return geminiProvider;
  }
  return new MockHintProvider();
}

/**
 * Factory creating the active AI Code Health provider based on environment configuration.
 * Returns Gemini provider if valid credentials exist, or deterministic Mock provider for dev/testing.
 */
export function createCodeHealthProvider(): ICodeHealthProvider {
  const geminiProvider = new GeminiHealthProvider();
  if (geminiProvider.isConfigured()) {
    return geminiProvider;
  }
  return new MockHealthProvider();
}


