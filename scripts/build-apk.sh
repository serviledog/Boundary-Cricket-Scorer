#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -x "$project_dir/.local-build-tools/jdk/bin/java" ]]; then
  export JAVA_HOME="$project_dir/.local-build-tools/jdk"
fi
if [[ -d "$project_dir/.local-build-tools/android-sdk" ]]; then
  export ANDROID_HOME="$project_dir/.local-build-tools/android-sdk"
fi
export ANDROID_USER_HOME="$project_dir/.local-build-tools/android-user"
export NODE_ENV=production
export GRADLE_USER_HOME="$project_dir/.local-build-tools/gradle-cache"
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}${ANDROID_HOME:+$ANDROID_HOME/platform-tools:}$PATH"
if ! command -v node >/dev/null && [[ -x /home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node ]]; then
  export PATH="/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
fi
command -v java >/dev/null || { echo 'Install JDK 17 and set JAVA_HOME first.'; exit 1; }
command -v node >/dev/null || { echo 'Install Node.js 24 first.'; exit 1; }
[[ -n "${ANDROID_HOME:-}" ]] || { echo 'Install the Android SDK and set ANDROID_HOME first.'; exit 1; }
[[ -f "$project_dir/android/gradlew" ]] || { echo 'Generate Android files with npx expo prebuild --platform android first.'; exit 1; }
cd "$project_dir/android"
# Include both ARM architectures used by Android phones. Release bundles JavaScript.
./gradlew assembleRelease --no-daemon --max-workers=2 -Dorg.gradle.internal.http.connectionTimeout=60000 -Dorg.gradle.internal.http.socketTimeout=300000 -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
mkdir -p "$project_dir/artifacts"
output_name="Boundary-School-Cricket.apk"
package_name="$(node -e 'const c=require(process.argv[1])(); console.log(c.android.package)' "$project_dir/app.config.js")"
if [[ "$package_name" == *.development ]]; then
  output_name="Boundary-Cricket-Development.apk"
elif [[ "$package_name" == *.concept ]]; then
  output_name="Boundary-Cricket-Concept.apk"
fi
cp app/build/outputs/apk/release/app-release.apk "$project_dir/artifacts/$output_name"
printf '\nAPK saved to %s\n' "$project_dir/artifacts/$output_name"
