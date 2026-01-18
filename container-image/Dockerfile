FROM ubuntu:26.04 AS builder

# Install build dependencies
RUN apt-get update && \
    apt-get install -y \
    curl \
    git \
    gcc \
    make \
    cmake \
    libssl-dev \
    libev-dev \
    && rm -rf /var/lib/apt/lists/*

# Build rtty from source
RUN git clone --depth 1 --branch v9.0.4 --recurse-submodules https://github.com/zhaojh329/rtty.git /tmp/rtty && \
    cd /tmp/rtty && \
    mkdir build && cd build && \
    cmake .. && \
    make

FROM ubuntu:26.04

# Install runtime dependencies
RUN apt-get update && \
    apt-get install -y \
    ca-certificates \
    curl \
    login \
    libssl3 \
    libev4 \
    git \
    nano \
    && rm -rf /var/lib/apt/lists/*

# Copy rtty binary from builder
COPY --from=builder /tmp/rtty/build/src/rtty /usr/local/bin/rtty
RUN chmod +x /usr/local/bin/rtty

# Create sandbox user
RUN useradd -m -s /bin/bash sandbox

# Copy login-wrapper
COPY login-wrapper/login /usr/local/bin/login
RUN chmod +x /usr/local/bin/login

# Ensure login shells set a usable TERM
COPY container-image/term.sh /etc/profile.d/term.sh
RUN chmod 644 /etc/profile.d/term.sh

# Additional setup
USER sandbox
RUN curl -fsSL https://claude.ai/install.sh | bash && \
    rm -rf /home/sandbox/.claude /home/sandbox/.claude.json && \
    ln -s /var/lib/claude-storage/.claude /home/sandbox/.claude && \
    ln -s /var/lib/claude-storage/.claude.json /home/sandbox/.claude.json

COPY container-image/repo /home/sandbox/repo

# Ensure /usr/local/bin is first in PATH
ENV PATH=/usr/local/bin:$PATH

# Run as root (required for rtty to exec login)
USER root

# rtty will be started by the manager with appropriate args
