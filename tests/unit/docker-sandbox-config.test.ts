import { describe, it, expect } from "vitest";
import {
  buildDockerRunArgs,
  UnavailableSandboxBackend,
} from "@/lib/execution/docker-sandbox";
import { SANDBOX_CONFIG } from "@/config/sandbox";

describe("Docker Sandbox Configuration & Hardening", () => {
  it("builds strictly isolated container arguments", () => {
    const args = buildDockerRunArgs({
      containerName: "test_sandbox_123",
      memoryMb: 256,
    });

    // Verify key security flags
    expect(args).toContain("--rm");
    expect(args).toContain("--name");
    expect(args).toContain("test_sandbox_123");

    // Unprivileged user
    expect(args).toContain("--user");
    expect(args[args.indexOf("--user") + 1]).toBe(SANDBOX_CONFIG.NON_ROOT_USER);

    // Read-only root filesystem
    expect(args).toContain("--read-only");

    // Network disabled
    expect(args).toContain("--network");
    expect(args[args.indexOf("--network") + 1]).toBe("none");

    // Dropped capabilities
    expect(args).toContain("--cap-drop");
    expect(args[args.indexOf("--cap-drop") + 1]).toBe("ALL");

    // No new privileges
    expect(args).toContain("--security-opt");
    expect(args[args.indexOf("--security-opt") + 1]).toBe("no-new-privileges");

    // Memory limits
    expect(args).toContain("--memory");
    expect(args[args.indexOf("--memory") + 1]).toBe("256m");

    // PID limit (fork bomb defense)
    expect(args).toContain("--pids-limit");
    expect(args[args.indexOf("--pids-limit") + 1]).toBe(String(SANDBOX_CONFIG.PIDS_LIMIT));

    // Ephemeral tmpfs (no host mounts)
    expect(args).toContain("--tmpfs");
    const tmpfsIndices = args.reduce<number[]>((acc, val, idx) => (val === "--tmpfs" ? [...acc, idx] : acc), []);
    expect(tmpfsIndices.length).toBeGreaterThanOrEqual(2);

    // Image tag
    expect(args).toContain(SANDBOX_CONFIG.IMAGE);
  });

  it("UnavailableSandboxBackend safely rejects execution without executing code", async () => {
    const backend = new UnavailableSandboxBackend("Docker daemon not running");
    const response = await backend.execute({
      language: "c",
      sourceCode: "int main() { return 0; }",
    });

    expect(response.status).toBe("system_error");
    expect(response.stdout).toBe("");
    expect(response.stderr).toContain("Code execution is currently unavailable");
    expect(response.stderr).toContain("Docker daemon not running");
    expect(response.stderr).toContain("Untrusted code execution is prohibited directly on the host");
    expect(response.exitCode).toBeNull();
  });
});
