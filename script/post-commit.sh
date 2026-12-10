#!/bin/sh

root=$(git rev-parse --show-toplevel) || exit 0
sh "$root/script/check-rebase.sh" --post-commit
