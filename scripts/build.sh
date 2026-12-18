#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
deliverables_dir="${NEWHERE_OUTPUT_DIR:-$project_dir/dist}"
scratch_dir="${NEWHERE_BUILD_DIR:-$project_dir/.build/xcode}"
mkdir -p "$deliverables_dir" "$scratch_dir"
uv run --no-project "$project_dir/scripts/generate-project.py"
xcodebuild -project "$project_dir/NewHere.xcodeproj" -scheme NewHere -configuration Release -derivedDataPath "$scratch_dir" CODE_SIGNING_ALLOWED=NO "$@" build
app="$deliverables_dir/New Here.app"
if [[ -e "$app" ]]; then
    /usr/bin/ditto "$app" "$scratch_dir/Previous New Here.app"
    rm -rf "$app"
fi
/usr/bin/ditto "$scratch_dir/Build/Products/Release/New Here.app" "$app"
/usr/bin/xattr -cr "$app"
/usr/bin/codesign --force --sign - --entitlements "$project_dir/FinderExtension/Extension.entitlements" "$app/Contents/PlugIns/NewHereFinder.appex"
/usr/bin/codesign --force --sign - "$app"
/usr/bin/codesign --verify --deep --strict "$app"
printf 'Built: %s\n' "$app"
