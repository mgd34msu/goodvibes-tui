#!/bin/sh
# Compatibility entry point for the GoodVibes monorepo uninstaller.
# Removes only the monorepo install's owned files; data is kept unless --purge.
set -eu

for required_command in curl bash mktemp; do
  command -v "$required_command" >/dev/null 2>&1 || {
    echo "Install the prerequisite: $required_command" >&2
    exit 1
  }
done

umask 077
download_dir=$(mktemp -d "${TMPDIR:-/tmp}/goodvibes-uninstall.XXXXXXXX")
trap 'rm -rf -- "$download_dir"' 0
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

url='https://raw.githubusercontent.com/mgd34msu/goodvibes-jev/main/scripts/uninstall.sh'
if ! curl --fail --show-error --location --proto '=https' --proto-redir '=https' \
  --tlsv1.2 --connect-timeout 15 --max-time 120 --retry 2 \
  --output "$download_dir/uninstall.sh" "$url"; then
  echo 'Unable to download the GoodVibes monorepo uninstaller; stopped.' >&2
  exit 1
fi

if bash "$download_dir/uninstall.sh" "$@"; then
  exit 0
else
  exit "$?"
fi
