#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
archive_path="$project_dir/dist/NewHere.xcarchive"
mkdir -p "$project_dir/dist"
uv run --no-project "$project_dir/scripts/generate-project.py"
case "${1:-archive}" in
    archive)
        xcodebuild -project "$project_dir/NewHere.xcodeproj" -scheme NewHereStore \
            -configuration Store -archivePath "$archive_path" \
            -derivedDataPath "$project_dir/.build/store" -allowProvisioningUpdates \
            ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO \
            CURRENT_PROJECT_VERSION="${NEWHERE_BUILD_NUMBER:-1}" archive
        ;;
    upload)
        xcodebuild -exportArchive -archivePath "$archive_path" \
            -exportOptionsPlist "$project_dir/scripts/ExportOptions.plist" \
            -exportPath "$project_dir/dist/testflight" -allowProvisioningUpdates
        ;;
    *) printf 'Usage: %s [archive|upload]\n' "$0" >&2; exit 2 ;;
esac
