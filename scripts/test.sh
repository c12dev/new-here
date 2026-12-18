#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
scratch_dir="${NEWHERE_TEST_DIR:-$project_dir/.build/test-checks}"
mkdir -p "$scratch_dir"
export CLANG_MODULE_CACHE_PATH="$scratch_dir/module-cache"
export SWIFTPM_MODULECACHE_OVERRIDE="$scratch_dir/module-cache"
cd "$project_dir"
swift test --build-system native --scratch-path "$scratch_dir/core"
xcrun swiftc "$project_dir"/Sources/NewHereCore/*.swift "$project_dir/App/ClipboardImage.swift" "$project_dir/Tests/Clipboard/main.swift" -o "$scratch_dir/clipboard-check"
"$scratch_dir/clipboard-check"
xcrun swiftc "$project_dir/App/GlobalShortcut.swift" "$project_dir/App/FinderFolder.swift" "$project_dir/Tests/Integration/main.swift" -o "$scratch_dir/shortcut-check"
"$scratch_dir/shortcut-check"
