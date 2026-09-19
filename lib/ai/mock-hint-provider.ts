import type {
  IHintProvider,
  HintInput,
  SolutionRevealInput,
} from "./provider.interface";
import type { AIHintResponse, AISolutionRevealResponse } from "@/lib/validation";

/**
 * Deterministic Safe Mock Progressive Hint Provider for development and automated testing.
 *
 * Emits progressive 4-level Socratic hints and solution reveals for standard C patterns
 * without making external network or API calls.
 */
export class MockHintProvider implements IHintProvider {
  async generateHint(input: HintInput): Promise<AIHintResponse> {
    const code = input.sourceCode;
    const level = input.requestedLevel;

    // Pattern 1: C scanf address vs value
    const scanfMatch = code.match(/scanf\s*\(\s*"[^"]*%d[^"]*"\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/);
    if (scanfMatch && !scanfMatch[0].includes("&")) {
      const varName = scanfMatch[1];
      const hints: Record<1 | 2 | 3 | 4, string> = {
        1: `Think about what scanf needs in order to store a value into '${varName}'.`,
        2: `In C, scanf requires a memory location (address) to write input into, rather than the variable's current value.`,
        3: `What operator in C gives you the memory address of '${varName}' so scanf can write into it?`,
        4: `Look at the second argument of scanf. Prefix '${varName}' with the address-of operator '&' so scanf receives its address.`,
      };

      return {
        level,
        content: hints[level],
        concept: "pointers-and-addresses",
      };
    }

    // Pattern 2: Missing semicolon
    if (
      code.includes("int main") &&
      code.split("\n").some(
        (l) =>
          l.trim().length > 0 &&
          !l.trim().endsWith(";") &&
          !l.trim().endsWith("{") &&
          !l.trim().endsWith("}") &&
          !l.trim().startsWith("#") &&
          !l.trim().startsWith("//") &&
          !l.includes("int main")
      )
    ) {
      const hints: Record<1 | 2 | 3 | 4, string> = {
        1: "Take a close look at how statements are terminated in your code.",
        2: "In C, every executable statement must be explicitly terminated with a delimiter character.",
        3: "Check the line indicated by the compiler diagnostic. Does it end with the proper statement delimiter?",
        4: "Add a terminating semicolon ';' at the end of the statement before moving to the next line.",
      };

      return {
        level,
        content: hints[level],
        concept: "c-syntax-rules",
      };
    }

    // Pattern 3: Infinite loop
    if (code.includes("while(1)") || code.includes("while (1)") || code.includes("while(true)")) {
      const hints: Record<1 | 2 | 3 | 4, string> = {
        1: "What condition causes this loop to stop running?",
        2: "A loop must evaluate a condition that eventually changes to false, or contain an explicit exit branch.",
        3: "Notice that the loop condition is constant. How can you update state inside the loop body to reach termination?",
        4: "Add a terminating condition with a 'break' statement or replace the constant loop condition with a variable check.",
      };

      return {
        level,
        content: hints[level],
        concept: "loop-termination",
      };
    }

    // Pattern 4: Off-by-one array bounds
    if (code.includes("<= 10") && code.includes("[10]")) {
      const hints: Record<1 | 2 | 3 | 4, string> = {
        1: "What is the index of the first element in a C array?",
        2: "Arrays in C are 0-indexed. An array declared with size 10 has valid indices from 0 up to 9.",
        3: "Examine the loop upper bound. Is the comparison '<=' or '<'?",
        4: "Change the loop condition from '<= 10' to '< 10' so index 10 is never accessed.",
      };

      return {
        level,
        content: hints[level],
        concept: "array-bounds",
      };
    }

    // Default / Generic Progressive Hints
    const genericHints: Record<1 | 2 | 3 | 4, string> = {
      1: "Consider what the expected behavior should be for this program step.",
      2: `Review the foundational rules of ${input.diagnosis.underlyingConcept || "this programming concept"}.`,
      3: "Examine where the variable state or control flow differs from the expected program logic.",
      4: `Adjust the logic in the flagged section to correctly handle ${input.diagnosis.rootCause}.`,
    };

    return {
      level,
      content: genericHints[level],
      concept: input.diagnosis.underlyingConcept || "general-logic",
    };
  }

  async generateSolution(input: SolutionRevealInput): Promise<AISolutionRevealResponse> {
    const code = input.sourceCode;

    // Pattern 1: scanf address fix
    const scanfMatch = code.match(/scanf\s*\(\s*"[^"]*%d[^"]*"\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/);
    if (scanfMatch && !scanfMatch[0].includes("&")) {
      const varName = scanfMatch[1];
      const fixedCode = code.replace(
        scanfMatch[0],
        `scanf("%d", &${varName})`
      );

      return {
        solutionCode: fixedCode,
        explanation: `In C, 'scanf' requires the memory address of the destination variable. Passing '&${varName}' allows scanf to write the input value directly into the memory allocated for '${varName}'.`,
        concept: "pointers-and-addresses",
      };
    }

    // Pattern 2: Missing semicolon fix
    const lines = code.split("\n");
    const missingLineIdx = lines.findIndex(
      (l) =>
        l.trim().length > 0 &&
        !l.trim().endsWith(";") &&
        !l.trim().endsWith("{") &&
        !l.trim().endsWith("}") &&
        !l.trim().startsWith("#") &&
        !l.trim().startsWith("//") &&
        !l.includes("int main")
    );
    if (missingLineIdx >= 0) {
      lines[missingLineIdx] = `${lines[missingLineIdx]};`;
      return {
        solutionCode: lines.join("\n"),
        explanation: "Statements in C must end with a semicolon ';'. Adding the semicolon completes the statement syntax.",
        concept: "c-syntax-rules",
      };
    }

    // Pattern 3: Infinite loop fix
    if (code.includes("while(1)") || code.includes("while (1)")) {
      const fixedCode = code.replace(/while\s*\(\s*1\s*\)/, "while (running)");
      return {
        solutionCode: fixedCode,
        explanation: "Replaced the constant loop condition with a state variable that terminates when the target condition is met.",
        concept: "loop-termination",
      };
    }

    // Pattern 4: Off-by-one fix
    if (code.includes("<= 10")) {
      const fixedCode = code.replace("<= 10", "< 10");
      return {
        solutionCode: fixedCode,
        explanation: "Arrays of size 10 only have valid indices from 0 to 9. Changing '<= 10' to '< 10' prevents out-of-bounds access.",
        concept: "array-bounds",
      };
    }

    // Default solution
    return {
      solutionCode: code,
      explanation: "Verify logic flow and test with diverse test cases.",
      concept: input.diagnosis.underlyingConcept || "general-logic",
    };
  }
}
