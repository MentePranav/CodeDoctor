import type { AuthenticatedContext } from "@/types/auth";
import type {
  CodeHealthReport,
  HealthDimension,
  HealthStatus,
  PrimaryIssue,
  HealthEvidence,
} from "@/types/health";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ICodeHealthProvider, CodeHealthInput } from "@/lib/ai/provider.interface";
import { AuthorizationPolicy } from "@/server/policies";
import { NotFoundError } from "@/server/errors";

export class CodeHealthService {
  constructor(
    private readonly submissionRepo: ISubmissionRepository,
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly healthProvider: ICodeHealthProvider
  ) {}

  /**
   * Generates a deterministic, evidence-grounded Code Health Report for a submission.
   *
   * Synthesis Pipeline:
   * 1. Validates authenticated session & asserts submission ownership.
   * 2. Extracts observable compiler/execution facts (exitCode, stderr, executionStatus).
   * 3. Incorporates diagnostic findings if present.
   * 4. Synthesizes AI inferences for readability and efficiency through strict quarantine.
   * 5. Computes the 5 health dimensions and derives overall status deterministically.
   */
  async generateReport(
    authContext: AuthenticatedContext,
    submissionId: string
  ): Promise<CodeHealthReport> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 1. Fetch submission and assert ownership
    const submission = await this.submissionRepo.findById(submissionId, authContext.userId);
    if (!submission) {
      throw new NotFoundError("Submission not found or not accessible.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, submission.userId, "submission");

    // 2. Fetch linked diagnosis if available
    const diagnosis = await this.diagnosisRepo.findBySubmissionId(
      submissionId,
      authContext.userId
    );

    // 3. AI Health Analysis (Readability, Efficiency, Inferences)
    const aiInput: CodeHealthInput = {
      language: submission.language,
      sourceCode: submission.sourceCode,
      executionStatus: submission.executionStatus,
      stdout: submission.stdout,
      stderr: submission.stderr,
      exitCode: submission.exitCode,
      diagnosis,
    };

    const aiOutput = await this.healthProvider.generateHealthAnalysis(aiInput);

    // 4. Compute 5 Dimensions Deterministically
    const syntaxDim = this.computeSyntaxDimension(submission);
    const logicDim = this.computeLogicDimension(submission, diagnosis, aiOutput);
    const memoryDim = this.computeMemoryDimension(submission, diagnosis, aiOutput);
    const readabilityDim = this.computeReadabilityDimension(aiOutput);
    const efficiencyDim = this.computeEfficiencyDimension(submission, aiOutput);

    const dimensions: HealthDimension[] = [
      syntaxDim,
      logicDim,
      memoryDim,
      readabilityDim,
      efficiencyDim,
    ];

    // 5. Compute Deterministic Overall Status
    const overallStatus = this.computeOverallStatus(dimensions);

    // 6. Derive Primary Issue
    const primaryIssue = this.derivePrimaryIssue(diagnosis, dimensions);

    // 7. Assemble Recommendations
    const recommendations =
      aiOutput.recommendations && aiOutput.recommendations.length > 0
        ? aiOutput.recommendations
        : ["Continue refining code structure and testing with diverse edge cases."];

    return {
      id: `chr_${submission.id}`,
      submissionId: submission.id,
      userId: authContext.userId,
      overallStatus,
      dimensions,
      primaryIssue,
      recommendations,
      generatedAt: new Date(),
    };
  }

  private computeSyntaxDimension(submission: {
    executionStatus: string;
    stderr?: string | null;
  }): HealthDimension {
    const evidence: HealthEvidence[] = [];

    if (submission.executionStatus === "compile_error") {
      evidence.push({
        source: "compiler",
        message: submission.stderr || "Compilation failed with syntax or parsing errors.",
        severity: "error",
      });
      return {
        dimension: "syntax",
        status: "ERROR",
        summary: "Code failed to compile due to syntax or parsing errors.",
        evidence,
        confidence: 1.0,
      };
    }

    if (submission.executionStatus === "completed" || submission.executionStatus === "runtime_error" || submission.executionStatus === "time_limit_exceeded") {
      evidence.push({
        source: "compiler",
        message: "Source code compiled and parsed cleanly without syntax errors.",
        severity: "info",
      });
      return {
        dimension: "syntax",
        status: "HEALTHY",
        summary: "Syntax is valid and successfully compiled.",
        evidence,
        confidence: 1.0,
      };
    }

    return {
      dimension: "syntax",
      status: "UNKNOWN",
      summary: "Compilation has not been executed yet.",
      evidence: [],
      limitations: ["Compilation execution evidence is unavailable in the current state."],
    };
  }

  private computeLogicDimension(
    submission: { executionStatus: string; stderr?: string | null; exitCode?: number | null },
    diagnosis: { bugCategory: string; rootCause: string; severity: string } | null,
    aiOutput: import("@/lib/validation/health.schema").AICodeHealthResponse
  ): HealthDimension {
    const evidence: HealthEvidence[] = [];

    if (submission.executionStatus === "runtime_error") {
      evidence.push({
        source: "runtime",
        message: submission.stderr || `Program crashed with non-zero exit code (${submission.exitCode}).`,
        severity: "error",
      });
      return {
        dimension: "logic",
        status: "ERROR",
        summary: "Runtime crash occurred during execution.",
        evidence,
        confidence: 1.0,
      };
    }

    if (submission.executionStatus === "time_limit_exceeded") {
      evidence.push({
        source: "execution",
        message: "Program exceeded maximum CPU execution time limit.",
        severity: "error",
      });
      return {
        dimension: "logic",
        status: "ERROR",
        summary: "Execution timed out (likely infinite loop or recursion).",
        evidence,
        confidence: 1.0,
      };
    }

    if (diagnosis && (diagnosis.bugCategory === "infinite_loop" || diagnosis.bugCategory === "logic_flaw" || diagnosis.bugCategory === "off_by_one")) {
      const isCritical = diagnosis.severity === "critical";
      evidence.push({
        source: "static_analysis",
        message: diagnosis.rootCause,
        severity: isCritical ? "error" : "warning",
      });
      return {
        dimension: "logic",
        status: isCritical ? "ERROR" : "WARNING",
        summary: diagnosis.rootCause,
        evidence,
        confidence: 0.9,
      };
    }

    if (aiOutput.logicConcern?.detected) {
      const severity = aiOutput.logicConcern.severity === "error" ? "error" : "warning";
      evidence.push({
        source: "ai_inference",
        message: aiOutput.logicConcern.summary || "Potential logic anomaly detected.",
        severity,
      });
      return {
        dimension: "logic",
        status: severity === "error" ? "ERROR" : "WARNING",
        summary: aiOutput.logicConcern.summary || "Potential logic anomaly detected.",
        evidence,
        confidence: 0.8,
        limitations: ["Inferred by AI static analysis. Not verified against expected test outputs."],
      };
    }

    if (submission.executionStatus === "completed") {
      evidence.push({
        source: "execution",
        message: "Program executed to completion with exit code 0.",
        severity: "info",
      });
      return {
        dimension: "logic",
        status: "HEALTHY",
        summary: "No runtime crashes or fatal logic exceptions observed.",
        evidence,
        confidence: 0.85,
        limitations: ["Absence of runtime crash does not guarantee algorithmic correctness against all edge cases."],
      };
    }

    return {
      dimension: "logic",
      status: "UNKNOWN",
      summary: "Insufficient execution evidence to evaluate algorithmic correctness.",
      evidence: [],
      limitations: ["No execution output or test assertion data available."],
    };
  }

  private computeMemoryDimension(
    submission: { sourceCode: string },
    diagnosis: { bugCategory: string; rootCause: string; severity: string } | null,
    aiOutput: import("@/lib/validation/health.schema").AICodeHealthResponse
  ): HealthDimension {
    const evidence: HealthEvidence[] = [];

    // Check for explicit memory hazards (e.g. scanf missing & or buffer overflow)
    if (diagnosis && (diagnosis.bugCategory === "misunderstood_api" || diagnosis.bugCategory === "memory_leak" || diagnosis.bugCategory === "null_or_undefined_dereference")) {
      evidence.push({
        source: "static_analysis",
        message: diagnosis.rootCause,
        severity: "error",
      });
      return {
        dimension: "memory",
        status: "ERROR",
        summary: "Memory addressing hazard identified in pointer or variable argument handling.",
        evidence,
        confidence: 0.95,
        limitations: ["Static check observation. Always verify pointer address passing."],
      };
    }

    if (aiOutput.memoryConcern?.detected) {
      const severity = aiOutput.memoryConcern.severity === "error" ? "error" : "warning";
      evidence.push({
        source: "ai_inference",
        message: aiOutput.memoryConcern.summary || "Potential memory safety hazard detected.",
        severity,
      });
      return {
        dimension: "memory",
        status: severity === "error" ? "ERROR" : "WARNING",
        summary: aiOutput.memoryConcern.summary || "Potential memory safety hazard detected.",
        evidence,
        confidence: 0.85,
        limitations: ["Inferred by static analysis. Dynamic memory sanitizer not configured."],
      };
    }

    evidence.push({
      source: "static_analysis",
      message: "No unaddressed pointer mutations or buffer out-of-bounds violations observed in inspected code.",
      severity: "info",
    });

    return {
      dimension: "memory",
      status: "HEALTHY",
      summary: "No memory safety violations observed by available checks.",
      evidence,
      confidence: 0.8,
      limitations: ["No memory-safety violation was observed by the available checks. This does not prove the program is memory-safe."],
    };
  }

  private computeReadabilityDimension(
    aiOutput: import("@/lib/validation/health.schema").AICodeHealthResponse
  ): HealthDimension {
    const evidence: HealthEvidence[] = (aiOutput.readabilityObservations || []).map((obs) => ({
      source: "ai_inference",
      message: obs,
      severity: aiOutput.readabilityStatus === "WARNING" ? "warning" : "info",
    }));

    return {
      dimension: "readability",
      status: aiOutput.readabilityStatus,
      summary: aiOutput.readabilitySummary,
      evidence,
      confidence: 0.9,
    };
  }

  private computeEfficiencyDimension(
    submission: { executionStatus: string },
    aiOutput: import("@/lib/validation/health.schema").AICodeHealthResponse
  ): HealthDimension {
    if (submission.executionStatus === "time_limit_exceeded") {
      return {
        dimension: "efficiency",
        status: "ERROR",
        summary: "Execution timed out exceeding time limit threshold.",
        evidence: [
          {
            source: "execution",
            message: "Program execution did not terminate within allowed CPU time limit.",
            severity: "error",
          },
        ],
        confidence: 1.0,
      };
    }

    const evidence: HealthEvidence[] = (aiOutput.efficiencyObservations || []).map((obs) => ({
      source: "ai_inference",
      message: obs,
      severity: aiOutput.efficiencyStatus === "ERROR" ? "error" : aiOutput.efficiencyStatus === "WARNING" ? "warning" : "info",
    }));

    return {
      dimension: "efficiency",
      status: aiOutput.efficiencyStatus,
      summary: aiOutput.efficiencySummary,
      evidence,
      confidence: 0.85,
    };
  }

  private computeOverallStatus(dimensions: HealthDimension[]): HealthStatus {
    if (dimensions.some((d) => d.status === "ERROR")) {
      return "ERROR";
    }
    if (dimensions.some((d) => d.status === "WARNING")) {
      return "WARNING";
    }
    if (dimensions.every((d) => d.status === "HEALTHY")) {
      return "HEALTHY";
    }
    return "UNKNOWN";
  }

  private derivePrimaryIssue(
    diagnosis: { rootCause: string; explanation: string; severity: string; underlyingConcept?: string } | null,
    dimensions: HealthDimension[]
  ): PrimaryIssue | undefined {
    if (diagnosis) {
      return {
        title: diagnosis.rootCause,
        explanation: diagnosis.explanation,
        severity: diagnosis.severity === "critical" ? "error" : "warning",
        underlyingConcept: diagnosis.underlyingConcept,
      };
    }

    const errorDim = dimensions.find((d) => d.status === "ERROR");
    if (errorDim) {
      return {
        title: errorDim.summary,
        explanation: errorDim.evidence[0]?.message || errorDim.summary,
        severity: "error",
      };
    }

    const warnDim = dimensions.find((d) => d.status === "WARNING");
    if (warnDim) {
      return {
        title: warnDim.summary,
        explanation: warnDim.evidence[0]?.message || warnDim.summary,
        severity: "warning",
      };
    }

    return undefined;
  }
}
