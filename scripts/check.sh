#!/bin/sh
# Pre-commit checks: formatting, then clippy and tests for every combination
# of Cargo features (none, each alone, all of them...). `default` is empty,
# so it is excluded to avoid checking every combination twice. Needs cargo-hack.
# Also builds with the oldest Rust that Cargo.toml promises, if rustup has it.
set -eu
cd "$(dirname "$0")/.."

cargo fmt --check
cargo hack --feature-powerset --exclude-features default clippy --all-targets -- -D warnings
cargo hack --feature-powerset --exclude-features default test --quiet

msrv=$(sed -n 's/^rust-version = "\(.*\)"/\1/p' Cargo.toml)
if rustup run "$msrv" true 2>/dev/null; then
    cargo "+$msrv" check --quiet --all-features --target-dir target/msrv
else
    echo "Rust $msrv not checked; to do it: rustup toolchain install $msrv --profile minimal"
fi
