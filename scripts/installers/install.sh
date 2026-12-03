#!/bin/sh
set -eu
command -v node >/dev/null 2>&1 || { printf '%s\n' 'Install Node.js 22 or newer and add it to PATH.' >&2; exit 1; }
stage='__DELIVERY_WIKI_STAGE__'
if [ ! -t 0 ] && ( : </dev/tty ) 2>/dev/null; then
  exec node --input-type=module -e "$stage" -- "$@" </dev/tty
fi
exec node --input-type=module -e "$stage" -- "$@"
