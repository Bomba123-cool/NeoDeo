#!/bin/bash
# Собирает подписанный файл для Google Play. В первый раз создаёт ключ подписи.
# Ключ и пароль к нему лежат только на этом компьютере (в git не попадают) и на экран не выводятся.
# Запуск: npm run release:android
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
KEY=android/neodeo-upload.keystore
PROPS=android/keystore.properties
AAB=android/app/build/outputs/bundle/release/app-release.aab

if [ -f "$KEY" ] && [ -f "$PROPS" ]; then
  echo "1/3 Ключ подписи уже есть, использую его"
elif [ -f "$KEY" ] || [ -f "$PROPS" ]; then
  echo "❌ Найдена только половина ключа: нужны оба файла, $KEY и $PROPS. Восстановите второй из копии."; exit 1
else
  echo "1/3 Создаю ключ подписи"
  umask 077
  NEODEO_KEY_PASS="$(openssl rand -hex 24)"; export NEODEO_KEY_PASS
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEY" -storetype PKCS12 -alias neodeo -keyalg RSA -keysize 4096 \
    -validity 10000 -dname "CN=NeoDeo" -storepass:env NEODEO_KEY_PASS -keypass:env NEODEO_KEY_PASS 2>/dev/null
  printf 'storeFile=neodeo-upload.keystore\nstorePassword=%s\nkeyAlias=neodeo\nkeyPassword=%s\n' "$NEODEO_KEY_PASS" "$NEODEO_KEY_PASS" > "$PROPS"
  unset NEODEO_KEY_PASS
fi

echo "2/3 Собираю приложение"
npm run build:app >/dev/null
npx cap sync android >/dev/null
(cd android && ./gradlew bundleRelease -q)

echo "3/3 Проверяю подпись"
"$JAVA_HOME/bin/jarsigner" -verify "$AAB" | grep -q "jar verified" || { echo "❌ Файл не подписан"; exit 1; }
echo "✅ Готово: $AAB"
echo "Сохраните копию двух файлов в надёжном месте, не в чате и не в GitHub:"
echo "   $KEY"
echo "   $PROPS"
