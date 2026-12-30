#!/usr/bin/env bash
#
# Packages freeze their published migrations at the first RC or stable tag,
# whichever comes first. Products freeze at their first stable tag. Beta
# tags never freeze migrations. Once stable, the main branch and optional
# database/migrations/.frozen baseline are protected too, and new migrations
# follow expand / contract (F21).

# Usage: scripts/migrations-frozen.sh [base-ref]   (from the repository root, with the tags and
#        origin/main fetched; base-ref is the PR's base branch, e.g. origin/develop)

set -euo pipefail

DIR="database/migrations"
BASELINE="$DIR/.frozen"
BASE_REF="${1:-}"
errors=0

fail() {
    printf 'FAIL: %s\n' "$1" >&2
    errors=$((errors + 1))
}

# The blob of a file in the checked-out tree; empty when the file is gone.
current_blob() {
    if [ -f "$1" ]; then
        git hash-object "$1"
    fi
}

# Every migration of `$1` must be unchanged in the checked-out tree.
compare_with_ref() {
    local ref="$1" metadata mode blob path

    printf '==> Migrations of %s\n' "$ref"

    while IFS=$'\t' read -r -d '' metadata path; do
        mode="${metadata%% *}"
        blob="${metadata##* }"
        [ "$mode" = "100644" ] || [ "$mode" = "100755" ] || continue
        case "$path" in *.php) ;; *) continue ;; esac

        local now
        now="$(current_blob "$path")"

        if [ -z "$now" ]; then
            fail "$path exists on $ref and was deleted or renamed: add a new migration instead"
        elif [ "$now" != "$blob" ]; then
            fail "$path exists on $ref and was modified: add a new migration instead"
        fi
    done < <(git ls-tree -rz "$ref" -- "$DIR/")
}

STABLE_TAG="$(git tag --list 'v*' --sort=-v:refname | sed -nE '/^v[0-9]+\.[0-9]+\.[0-9]+$/p' | sed -n '1p')"
FIRST_RC_TAG=''
LATEST_RC_TAG=''

if [ -f qiick-standards.json ] && node -e 'process.exit(require("./qiick-standards.json").package === true ? 0 : 1)'; then
    PACKAGE_RC_TAGS="$(git tag --list 'v*' --sort=v:refname | sed -nE '/^v[0-9]+\.[0-9]+\.[0-9]+-rc(\.[0-9]+)?$/p')"
    FIRST_RC_TAG="$(printf '%s\n' "$PACKAGE_RC_TAGS" | sed -n '1p')"
    LATEST_RC_TAG="$(printf '%s\n' "$PACKAGE_RC_TAGS" | sed -n '$p')"
fi

if [ -z "$STABLE_TAG" ] && [ -z "$FIRST_RC_TAG" ]; then
    printf 'No stable release yet: migrations are editable (decision 2026-11-20)\n'
    exit 0
fi

if [ -n "$FIRST_RC_TAG" ]; then
    compare_with_ref "$FIRST_RC_TAG"

    if [ "$LATEST_RC_TAG" != "$FIRST_RC_TAG" ]; then
        compare_with_ref "$LATEST_RC_TAG"
    fi
fi

if [ -n "$STABLE_TAG" ]; then
    if git rev-parse --verify --quiet origin/main >/dev/null; then
        compare_with_ref origin/main
    fi

    compare_with_ref "$STABLE_TAG"
fi

if [ -n "$STABLE_TAG" ]; then
    # Expand / contract (F21): a migration added since the stable tag never breaks
    # the previous release's code without saying which release stopped using it.
    printf '==> Expand / contract since %s\n' "$STABLE_TAG"
    new_migrations=()

    while IFS= read -r -d '' path; do
        git cat-file -e "$STABLE_TAG:$path" 2>/dev/null || new_migrations+=("$path")
    done < <([ ! -d "$DIR" ] || find "$DIR" -type f -name '*.php' -print0)

    if [ "${#new_migrations[@]}" -gt 0 ]; then
        node "$(dirname "${BASH_SOURCE[0]}")/check-expand-contract.mjs" "$STABLE_TAG" "${new_migrations[@]}" || errors=$((errors + 1))
    fi

    printf '==> Freeze baseline %s\n' "$BASELINE"

    [ -f "$BASELINE" ] || printf 'No %s: only main and the latest stable tag are compared.\n' "$BASELINE"

    if [ -f "$BASELINE" ]; then
        while read -r blob path; do
            case "$blob" in '' | '#'*) continue ;; esac

            now="$(current_blob "$path")"

            if [ -z "$now" ]; then
                fail "$path is frozen ($BASELINE) and was deleted or renamed: add a new migration instead"
            elif [ "$now" != "$blob" ]; then
                fail "$path is frozen ($BASELINE) and was modified: add a new migration instead"
            fi
        done < "$BASELINE"

        # The baseline only grows: every line of the base branch's copy is still there.
        if [ -n "$BASE_REF" ] && git cat-file -e "$BASE_REF:$BASELINE" 2>/dev/null; then
            while IFS= read -r line; do
                grep -qxF -- "$line" "$BASELINE" || fail "$BASELINE dropped or changed the line: $line"
            done < <(git show "$BASE_REF:$BASELINE" | grep -v '^#' | grep -v '^$')
        fi
    fi
fi

if [ "$errors" -gt 0 ]; then
    printf '\n%d problem(s). Released migrations are forward-only: revert the change and add a new migration (qiick standards, "Contracts: never break them"); a new migration that drops, renames or changes a column follows expand / contract (rules/operations.md, F21).\n' "$errors" >&2
    exit 1
fi

printf 'Migrations frozen: OK\n'
