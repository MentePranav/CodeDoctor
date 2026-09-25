/**
 * CodeDoctor Demo Execution Backend
 *
 * Implements deterministic, simulated execution results for local product demonstrations.
 *
 * CRITICAL SAFETY INVARIANTS:
 * 1. This backend is strictly for local interactive product demonstrations.
 * 2. It NEVER executes code on the host operating system.
 * 3. It NEVER invokes child_process, exec, spawn, eval, new Function, cmd, powershell, or bash.
 * 4. It only matches against a bounded set of deterministic demo scenarios.
 * 5. It is strictly disabled in production.
 */

import type { ExecutionRequest, ExecutionResponse, IExecutionBackend } from "./sandbox";
import { isDemoMode } from "@/config/demo";

export class DemoExecutionBackend implements IExecutionBackend {
  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    // Safety guard: ensure demo mode is active and not in production
    if (!isDemoMode()) {
      return {
        status: "system_error",
        stdout: "",
        stderr:
          "Demo execution backend is disabled. To execute code in production, active Docker sandbox runtime is required.",
        exitCode: 1,
        durationMs: null,
        memoryKb: null,
      };
    }

    const code = request.sourceCode;
    const stdin = request.stdin || "";

    // -------------------------------------------------------------
    // Scenario F: Beginner Broken scanf Example (Missing '&')
    // -------------------------------------------------------------
    const scanfNoAddressMatch = code.match(/scanf\s*\(\s*"[^"]*%d[^"]*"\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/);
    if (scanfNoAddressMatch && !scanfNoAddressMatch[0].includes("&")) {
      const varName = scanfNoAddressMatch[1];
      return {
        status: "runtime_error",
        stdout: "",
        stderr:
          `warning: format '%d' expects argument of type 'int *', but argument 2 has type 'int' [-Wformat=]\n` +
          `Segmentation fault (core dumped)\n` +
          `[Demo Mode: Simulated runtime crash. 'scanf' received uninitialized value of '${varName}' instead of address '&${varName}'].`,
        exitCode: 139,
        durationMs: 42,
        memoryKb: 1024,
      };
    }

    // -------------------------------------------------------------
    // Scenario B: Syntax / Compiler Error (e.g. missing semicolon)
    // -------------------------------------------------------------
    const lines = code.split("\n");
    const missingSemicolon = lines.some(
      (line) =>
        line.trim().length > 0 &&
        !line.trim().endsWith(";") &&
        !line.trim().endsWith("{") &&
        !line.trim().endsWith("}") &&
        !line.trim().startsWith("#") &&
        !line.trim().startsWith("//") &&
        !line.includes("int main") &&
        !line.includes("void main")
    );

    if (missingSemicolon) {
      return {
        status: "compile_error",
        stdout: "",
        stderr:
          `main.c: In function 'main':\n` +
          `main.c:6:5: error: expected ';' before 'return'\n` +
          `    return 0;\n` +
          `    ^~~~~~\n` +
          `[Demo Mode: Simulated compiler error].`,
        exitCode: 1,
        durationMs: 15,
        memoryKb: 0,
      };
    }

    // -------------------------------------------------------------
    // Scenario A: Fixed scanf Example / Successful Program
    // -------------------------------------------------------------
    if (
      (code.includes("scanf") && code.includes("&")) ||
      code.includes("Hello, World!") ||
      code.includes("Hello, CodeDoctor!") ||
      code.includes("printf(\"hello") ||
      code.includes("printf(\"Hello")
    ) {
      const numInput = stdin.trim() || "42";
      let stdout = "Hello, World!\n";
      if (code.includes("scanf") && code.includes("&")) {
        stdout = `Received: ${numInput}\n`;
      } else if (code.includes("Hello, CodeDoctor!")) {
        stdout = "Hello, CodeDoctor!\n";
      }
      return {
        status: "completed",
        stdout,
        stderr: "",
        exitCode: 0,
        durationMs: 28,
        memoryKb: 512,
      };
    }



    // -------------------------------------------------------------
    // Scenario D: Timeout / Infinite Loop
    // -------------------------------------------------------------
    if (code.includes("while(1)") || code.includes("while (1)") || code.includes("while(true)")) {
      return {
        status: "time_limit_exceeded",
        stdout: "",
        stderr:
          `Execution timed out. Program exceeded wall-clock limit (3.0s).\n` +
          `[Demo Mode: Simulated execution timeout].`,
        exitCode: null,
        durationMs: 3000,
        memoryKb: 1024,
      };
    }

    // -------------------------------------------------------------
    // Scenario C: Runtime Error / Division by Zero / Null Dereference
    // -------------------------------------------------------------
    if (code.includes("/ 0") || code.includes("/0") || code.includes("*ptr = NULL") || code.includes("*p = 10")) {
      return {
        status: "runtime_error",
        stdout: "",
        stderr:
          `Floating point exception (core dumped)\n` +
          `[Demo Mode: Simulated runtime error].`,
        exitCode: 136,
        durationMs: 20,
        memoryKb: 1024,
      };
    }

    // -------------------------------------------------------------
    // Scenario E: Output Flood
    // -------------------------------------------------------------
    if (code.includes("output_flood") || code.includes("flood")) {
      const repeated = "Demo output line\n".repeat(700);
      return {
        status: "completed",
        stdout: repeated,
        stderr: "",
        exitCode: 0,
        durationMs: 95,
        memoryKb: 2048,
      };
    }

    // -------------------------------------------------------------
    // Default Fallback: Safe Simulated Demo Output
    // -------------------------------------------------------------
    return {
      status: "completed",
      stdout:
        `[Demo Mode — Simulated Execution]\n` +
        `Program structure analyzed in local Demo Mode.\n` +
        `Real Docker sandbox execution is not active on this host.\n` +
        `Code length: ${code.length} characters.`,
      stderr: "",
      exitCode: 0,
      durationMs: 35,
      memoryKb: 512,
    };
  }
}
