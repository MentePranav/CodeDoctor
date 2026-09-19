import type { IDiagnosticianProvider, DiagnosticianInput } from "./provider.interface";
import type { AIDiagnosisResponseInput } from "@/lib/validation";

/**
 * Deterministic Safe Mock Provider for development and automated testing.
 *
 * Analyzes code patterns deterministically and returns structured diagnoses
 * without requiring external API credentials or network connectivity.
 */
export class MockDiagnosticianProvider implements IDiagnosticianProvider {
  async diagnose(input: DiagnosticianInput): Promise<AIDiagnosisResponseInput> {
    const code = input.sourceCode;
    const lines = code.split("\n");

    // Pattern 1: C scanf address vs value misconception: scanf("%d", x) without '&'
    const scanfMatch = code.match(/scanf\s*\(\s*"[^"]*%d[^"]*"\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/);
    if (scanfMatch && !scanfMatch[0].includes("&")) {
      const varName = scanfMatch[1];
      const lineIndex = lines.findIndex((l) => l.includes(scanfMatch[0]));

      return {
        bugCategory: "misunderstood_api",
        severity: "critical",
        rootCause: `scanf expects the memory address (&${varName}) for format '%d', but received the variable's value instead.`,
        underlyingConcept: "pointers-and-addresses",
        explanation:
          `In C, scanf must write input directly into memory. When you pass '${varName}', ` +
          `the function receives whatever value is currently stored in '${varName}'. ` +
          `To allow scanf to store the input, pass the address using the address-of operator '&${varName}'.`,
        confidence: 0.95,
        misconception: {
          detected: true,
          concept: "Variable Value vs Memory Address",
          confidence: 0.92,
          explanation:
            "Confusing the value of a variable with its location in memory when passing arguments to I/O routines.",
          relatedConcepts: ["pointers", "addresses", "scanf", "pass-by-reference"],
        },
        evidence: [
          {
            type: "source_pattern",
            message: `Call to scanf with integer format specifier '%d' passes '${varName}' without address operator '&'`,
            location: {
              line: lineIndex >= 0 ? lineIndex + 1 : 1,
              column: 5,
            },
          },
        ],
      };
    }

    // Pattern 2: Missing semicolon syntax error
    const missingSemicolonLine = lines.findIndex(
      (line) =>
        line.trim().length > 0 &&
        !line.trim().endsWith(";") &&
        !line.trim().endsWith("{") &&
        !line.trim().endsWith("}") &&
        !line.trim().startsWith("#") &&
        !line.trim().startsWith("//") &&
        !line.trim().startsWith("/*") &&
        !line.includes("int main") &&
        !line.includes("void main")
    );

    if (missingSemicolonLine >= 0) {
      return {
        bugCategory: "syntax_error",
        severity: "critical",
        rootCause: `Expected ';' at the end of statement on line ${missingSemicolonLine + 1}.`,
        underlyingConcept: "c-syntax-rules",
        explanation:
          "In C, statements must terminate with a semicolon ';'. Without it, the compiler treats the subsequent line as part of the current expression.",
        confidence: 0.98,
        misconception: {
          detected: true,
          concept: "Statement Delimitation",
          confidence: 0.85,
          explanation: "Assuming newline characters automatically terminate statements in C.",
        },
        evidence: [
          {
            type: "source_pattern",
            message: `Line ${missingSemicolonLine + 1} does not terminate with a semicolon`,
            location: {
              line: missingSemicolonLine + 1,
              column: lines[missingSemicolonLine].length + 1,
            },
          },
        ],
      };
    }

    // Pattern 3: Infinite loop (e.g. while(1) or missing loop increment)
    if (code.includes("while(1)") || code.includes("while (1)") || code.includes("while(true)")) {
      return {
        bugCategory: "infinite_loop",
        severity: "critical",
        rootCause: "Unbounded loop condition without guaranteed termination.",
        underlyingConcept: "loop-termination",
        explanation:
          "The while loop evaluates a constant true condition. Without an internal break or return statement, the program will execute indefinitely.",
        confidence: 0.9,
        misconception: {
          detected: true,
          concept: "Loop Termination Invariants",
          confidence: 0.88,
          explanation: "Omitting a state progression or exit condition within a loop body.",
        },
        evidence: [
          {
            type: "source_pattern",
            message: "Constant true expression in loop condition",
            location: { line: 1, column: 1 },
          },
        ],
      };
    }

    // Pattern 4: Off-by-one array bounds (e.g. <= sizeof or array[10] with loop to 10)
    if (code.includes("<= 10") && code.includes("[10]")) {
      return {
        bugCategory: "off_by_one",
        severity: "warning",
        rootCause: "Array index out of bounds: accessing index 10 in an array of size 10.",
        underlyingConcept: "array-bounds",
        explanation:
          "C arrays are 0-indexed. An array declared as arr[10] has valid indices from 0 to 9. Accessing index 10 invokes undefined behavior.",
        confidence: 0.94,
        misconception: {
          detected: true,
          concept: "0-Indexed Array Sizing",
          confidence: 0.9,
          explanation: "Treating array upper bound as inclusive of array capacity.",
        },
        evidence: [
          {
            type: "source_pattern",
            message: "Loop condition '<= 10' on array with size 10",
            location: { line: 1, column: 1 },
          },
        ],
      };
    }

    // Pattern 5: Default / Clean code (No significant bug detected)
    return {
      bugCategory: "logic_flaw",
      severity: "pedagogical_nudge",
      rootCause: "No significant syntax or runtime bugs detected in the code structure.",
      underlyingConcept: "program-structure",
      explanation:
        "Your code appears syntactically sound and well-structured. Make sure to test your program with diverse edge cases.",
      confidence: 0.96,
      misconception: {
        detected: false,
        concept: "none",
        confidence: 0.0,
      },
      evidence: [
        {
          type: "source_pattern",
          message: "Standard well-formed C program structure.",
        },
      ],
    };
  }
}
