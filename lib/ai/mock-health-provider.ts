import type { ICodeHealthProvider, CodeHealthInput } from "./provider.interface";
import type { AICodeHealthResponse } from "@/lib/validation/health.schema";

/**
 * Deterministic Safe Mock Code Health Provider for development and automated testing.
 * Emits structured readability, efficiency, logic, and memory safety analyses.
 */
export class MockHealthProvider implements ICodeHealthProvider {
  async generateHealthAnalysis(input: CodeHealthInput): Promise<AICodeHealthResponse> {
    const code = input.sourceCode;

    // Pattern 1: C scanf address issue
    const scanfMatch = code.match(/scanf\s*\(\s*"[^"]*%d[^"]*"\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/);
    if (scanfMatch && !scanfMatch[0].includes("&")) {
      const varName = scanfMatch[1];
      return {
        readabilityStatus: "HEALTHY",
        readabilitySummary: "Code follows clear layout and variable naming conventions.",
        readabilityObservations: ["Variable names are meaningful and concise."],
        efficiencyStatus: "HEALTHY",
        efficiencySummary: "Standard linear I/O operation with minimal CPU overhead.",
        efficiencyObservations: ["No redundant iterations or heavy allocations observed."],
        logicConcern: {
          detected: true,
          summary: `scanf receives the value of '${varName}' instead of its destination memory address.`,
          severity: "error",
        },
        memoryConcern: {
          detected: true,
          summary: `Passing an unaddressed variable '${varName}' to scanf causes an invalid memory write into arbitrary address space.`,
          severity: "error",
        },
        recommendations: [
          `Pass the memory address '&${varName}' to scanf.`,
          "Review pointer and address concepts in C input functions.",
        ],
      };
    }

    // Pattern 2: Missing semicolon / syntax error
    if (input.executionStatus === "compile_error" || code.includes("int main") && code.split("\n").some(
      (l) =>
        l.trim().length > 0 &&
        !l.trim().endsWith(";") &&
        !l.trim().endsWith("{") &&
        !l.trim().endsWith("}") &&
        !l.trim().startsWith("#") &&
        !l.trim().startsWith("//") &&
        !l.includes("int main")
    )) {
      return {
        readabilityStatus: "WARNING",
        readabilitySummary: "Statement termination is incomplete, making code intent ambiguous to the compiler.",
        readabilityObservations: ["At least one statement lacks a terminating delimiter."],
        efficiencyStatus: "UNKNOWN",
        efficiencySummary: "Algorithmic efficiency cannot be evaluated because the program does not compile.",
        efficiencyObservations: ["Compilation failed; runtime performance metrics are not applicable."],
        logicConcern: {
          detected: false,
        },
        memoryConcern: {
          detected: false,
        },
        recommendations: [
          "Add the missing semicolon ';' to terminate the statement.",
          "Check compiler diagnostics for exact line and column numbers.",
        ],
      };
    }

    // Pattern 3: Infinite loop
    if (code.includes("while(1)") || code.includes("while (1)") || code.includes("while(true)")) {
      return {
        readabilityStatus: "HEALTHY",
        readabilitySummary: "Loop structure is readable, but the termination condition is missing.",
        readabilityObservations: ["Clear indentation and block formatting."],
        efficiencyStatus: "ERROR",
        efficiencySummary: "Unbounded loop condition creates an infinite execution loop.",
        efficiencyObservations: ["Constant true expression causes 100% CPU core utilization without exiting."],
        logicConcern: {
          detected: true,
          summary: "Loop condition never evaluates to false.",
          severity: "error",
        },
        memoryConcern: {
          detected: false,
        },
        recommendations: [
          "Add a progression step or break statement inside the loop.",
          "Ensure loop termination condition is reachable under all execution branches.",
        ],
      };
    }

    // Pattern 4: Off-by-one array bounds
    if (code.includes("<= 10") && code.includes("[10]")) {
      return {
        readabilityStatus: "HEALTHY",
        readabilitySummary: "Standard iterative array traversal structure.",
        readabilityObservations: ["Clear loop variable naming."],
        efficiencyStatus: "HEALTHY",
        efficiencySummary: "Single-pass linear O(N) complexity.",
        efficiencyObservations: ["Optimal time complexity for array traversal."],
        logicConcern: {
          detected: true,
          summary: "Loop upper bound index matches array size instead of capacity minus one.",
          severity: "warning",
        },
        memoryConcern: {
          detected: true,
          summary: "Accessing index 10 on an array of size 10 constitutes an out-of-bounds memory violation.",
          severity: "error",
        },
        recommendations: [
          "Change loop condition from '<= 10' to '< 10'.",
          "Remember that C arrays of size N are 0-indexed with bounds from 0 to N-1.",
        ],
      };
    }

    // Pattern 5: Default / Clean code
    return {
      readabilityStatus: "HEALTHY",
      readabilitySummary: "Well-structured, idiomatic C code with clear variable and function naming.",
      readabilityObservations: ["Indentation and control flow are clean and maintainable."],
      efficiencyStatus: "HEALTHY",
      efficiencySummary: "Efficient execution flow without redundant computations.",
      efficiencyObservations: ["Linear operational overhead."],
      logicConcern: {
        detected: false,
      },
      memoryConcern: {
        detected: false,
      },
      recommendations: [
        "Code structure is healthy. Continue testing against diverse edge cases.",
      ],
    };
  }
}
