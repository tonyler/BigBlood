#!/bin/sh
set -eu
cd "$(dirname "$0")/walk"
blood --version | grep '^blood 0\.0\.23 '
blood pkg fetch
blood --frozen check
blood lint
blood test
blood --frozen build scene --target wasm32-unknown-unknown --emit cdylib -o ../site/walk.wasm
