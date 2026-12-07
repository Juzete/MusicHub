# Окружение разработки: факты и обходы

Записано после первой сборки. Часть вещей пришлось выяснять по ходу — здесь они зафиксированы, чтобы не
повторять.

## Что где лежит

| Что | Путь | Переменная |
|---|---|---|
| JDK 17.0.12 | `C:\Program Files\Java\jdk-17` | `JAVA_HOME` **не задан** в системе |
| Android SDK | `%LOCALAPPDATA%\Android\Sdk` | `ANDROID_HOME` **не задан** |
| Node 24.19.0 | `C:\Program Files\nodejs` | — |
| npm 11.17.0 | `C:\Program Files\nodejs\npm.cmd` | — |

`java` и `npm` не резолвятся в PowerShell напрямую: `npm` подхватывается как `npm.ps1`, а выполнение
скриптов в системе запрещено политикой. Поэтому в командах вызывать явно:

- `npm.cmd` / `npx.cmd`, не `npm` / `npx`;
- `& "$env:JAVA_HOME\bin\java.exe"`, либо выставлять `JAVA_HOME` в начале команды.

## Что пришлось доустановить в SDK

Шаблон React Native 0.88 требует больше, чем ставит Android Studio по умолчанию:

| Компонент | Было | Стало |
|---|---|---|
| build-tools | 36.0.0 | + 37.0.0 |
| NDK | нет | 27.1.12297006 |
| CMake | нет | 3.22.1 |
| cmdline-tools / sdkmanager | нет | установлены вручную (официальный zip) |

`platforms;android-37.0` уже был.

## Переменные, которые надо выставлять для сборки

Если рабочая среда запрещает запись вне каталога проекта, все кэши уводятся в репозиторий:

```powershell
$env:JAVA_HOME      = 'C:\Program Files\Java\jdk-17'
$env:ANDROID_HOME   = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = "$PWD\.gradle"
$env:npm_config_cache = "$PWD\.npm-cache"
```

Без `GRADLE_USER_HOME` Gradle пишет в `%USERPROFILE%\.gradle`; без `npm_config_cache` npm — в
`%LOCALAPPDATA%\npm-cache`. В обычном окружении эти переменные не нужны.

## Ограничения изолированной среды

1. **Metro не может запускать рабочие процессы** (`spawn EPERM` на `child_process.fork`). Сборщик JS
   падает при попытке создать workers. Решение: запускать Metro и Gradle вне ограничения.
2. **Gradle падает с файловым наблюдателем** (`Couldn't open current thread, error = 5`) и зависает
   после первого прогона. `--no-daemon` не помогает; помогает запуск с полным доступом к ФС.
3. **`%USERPROFILE%\.android` недоступен на запись** — AGP не может сохранить `analytics.settings`,
   а эмулятор не может писать образ AVD.

Практический вывод: сборки, Metro и эмулятор запускаются в обычном режиме с полным доступом к диску;
чтение и правка файлов проекта работают и в ограниченном.

## Как проверять на устройстве

Debug-сборка тянет JS с Metro по `adb reverse tcp:8081 tcp:8081`, и в этом окружении это пока не
заработало: приложение получает «Unable to load script», хотя бандл с хоста отдаётся (HTTP 200, 4.1 МБ).
Рабочий путь — **release-сборка со встроенным бандлом**:

```powershell
cd mobile\android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=x86_64
adb -s emulator-5554 install -r app\build\outputs\apk\release\app-release.apk
adb -s emulator-5554 shell am start -n com.juzetemusichub/.MainActivity
```

Release подписан debug-ключом из шаблона, поэтому ставится без настройки. Для быстрых итераций по UI
это медленнее, чем Metro, зато совпадает с тем, что мы проверяем в спайке (оффлайн, без сети).

## Эмулятор

- AVD: `Medium_Phone_API_37.0`, аппаратное ускорение WHPX работает.
- Запуск: `emulator -avd Medium_Phone_API_37.0 -no-boot-anim -no-snapshot-save`.
- Первый запуск приложения спрашивает разрешение «nearby devices» — это dev-поддержка React Native.
  Снимается: `adb shell pm grant com.juzetemusichub android.permission.NEARBY_WIFI_DEVICES`.

## Физическое устройство

Проверено на `A059` (Android 16, SDK 36, arm64-v8a) 2026-12-07.

- `adb devices` должен показать `device`; при `unauthorized` подтвердить RSA-ключ на телефоне
  (режим USB — `File transfer`, «USB controlled by» — `Connected Device`).
- Сборка под arm64: `.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`.
- **Bootstrap ждёт `POST_NOTIFICATIONS`** на первом запуске; без ответа `restore`/`consumeShare` не
  выполняются. Для автотестов: `adb shell pm grant com.juzetemusichub android.permission.POST_NOTIFICATIONS`.
- Share-файл надёжнее отправлять из собственной внешней папки приложения (file://), иначе
  content:// без grant даёт `SecurityException`:

  ```powershell
  adb push sample.m4a /sdcard/Android/data/com.juzetemusichub/files/sample.m4a
  adb shell am start -n com.juzetemusichub/.share.ShareActivity -a android.intent.action.SEND `
    -t audio/mp4 --eu android.intent.extra.STREAM `
    file:///sdcard/Android/data/com.juzetemusichub/files/sample.m4a --grant-read-uri-permission
  ```

- Перезапуск с сохранением данных: `adb install -r app-release.apk`, затем `am force-stop` +
  `am start`; альбом/позиция должны восстановиться из SQLite/MMKV.
