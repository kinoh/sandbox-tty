#!/bin/sh

if [ -z "${TERM:-}" ] || [ "${TERM}" = "dumb" ]; then
  export TERM="xterm-256color"
fi
