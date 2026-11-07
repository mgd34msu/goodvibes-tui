#!/bin/sh
# Compatibility entry point for https://goodvibes.sh/install.sh.
# The complete suite now installs from mgd34msu/goodvibes-jev.
# GOODVIBES_REF selects the suite branch/tag; all arguments are forwarded.
set -eu

script=install.sh
if [ "${GOODVIBES_UNINSTALL:-0}" = 1 ]; then
  script=uninstall.sh
fi
if [ "${1:-}" = --uninstall ]; then
  script=uninstall.sh
  shift
fi

for required_command in curl bash mktemp; do
  command -v "$required_command" >/dev/null 2>&1 || {
    echo "Install the prerequisite: $required_command" >&2
    exit 1
  }
done

umask 077
download_dir=$(mktemp -d "${TMPDIR:-/tmp}/goodvibes-install.XXXXXXXX")
trap 'rm -rf -- "$download_dir"' 0
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

url="https://raw.githubusercontent.com/mgd34msu/goodvibes-jev/main/scripts/$script"
if ! curl --fail --show-error --location --proto '=https' --proto-redir '=https' \
  --tlsv1.2 --connect-timeout 15 --max-time 120 --retry 2 \
  --output "$download_dir/$script" "$url"; then
  echo "Unable to download the GoodVibes monorepo $script; stopped." >&2
  exit 1
fi

# Download completely before executing; never run a partial network response.
if bash "$download_dir/$script" "$@"; then
  exit 0
else
  exit "$?"
fi
