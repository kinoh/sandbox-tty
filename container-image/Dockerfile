FROM ubuntu:22.04

# Install dependencies
RUN apt-get update && \
    apt-get install -y \
    curl \
    ca-certificates \
    login \
    && rm -rf /var/lib/apt/lists/*

# Install rtty client
RUN curl -Lso /usr/local/bin/rtty https://github.com/zhaojh329/rtty/releases/download/v8.1.4/rtty-linux-$(uname -m) && \
    chmod +x /usr/local/bin/rtty

# Create sandbox user
RUN useradd -m -s /bin/bash sandbox

# Copy login-wrapper
COPY login-wrapper/login /usr/local/bin/login
RUN chmod +x /usr/local/bin/login

# Ensure /usr/local/bin is first in PATH
ENV PATH=/usr/local/bin:$PATH

# Run as root (required for rtty to exec login)
USER root

# rtty will be started by the manager with appropriate args
