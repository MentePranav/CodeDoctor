# ==============================================================================
# CodeDoctor C Execution Sandbox Dockerfile
# ==============================================================================
# Base image: Minimal Alpine Linux with musl-dev & GCC toolchain
# Target: Secure, ephemeral, unprivileged compilation and execution of untrusted C code
# ==============================================================================

FROM alpine:3.20

# 1. Install build essentials and C compiler toolchain
RUN apk add --no-cache \
    gcc \
    musl-dev \
    libc-dev \
    coreutils \
    && rm -rf /var/cache/apk/*

# 2. Create unprivileged sandbox user and group (UID 10001 / GID 10001)
RUN addgroup -g 10001 sandbox && \
    adduser -u 10001 -G sandbox -s /bin/sh -D sandbox

# 3. Create ephemeral workspace directory with restricted sandbox user ownership
RUN mkdir -p /workspace /tmp && \
    chown -R sandbox:sandbox /workspace /tmp && \
    chmod 700 /workspace

# 4. Strip setuid and setgid permissions from all system binaries to prevent privilege escalation
RUN find / -perm /6000 -type f -exec chmod a-s {} + 2>/dev/null || true

# 5. Set default unprivileged user and working directory
USER sandbox:sandbox
WORKDIR /workspace

# 6. Default command (overridden dynamically during sandbox execution)
CMD ["/bin/sh"]
