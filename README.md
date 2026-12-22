# ResaleAI

Нативное macOS-приложение (Swift, SwiftUI, SwiftData) и десктопный порт для Windows (Electron, React, TypeScript) для учёта товарного флиппинга, ресейла и пользовательских источников дохода.

- **Версия:** `1.4` (тег `v1.4`)
- **Минимальная версия macOS:** macOS 15.0+
- **Windows:** Windows 10/11 (x64, Installer и Portable `.exe`)
- **Сборка macOS:** Xcode 16.0+ (Swift 5 language mode, `SWIFT_VERSION = 5.0`)
- **Приватность:** 100% офлайн — никаких фоновых сетевых запросов и телеметрии (подробнее в [PRIVACY.md](PRIVACY.md))

## Скачать (v1.4)

- **Все релизы:** [GitHub Releases (latest)](https://github.com/FLEYZEN-web/StatsAI/releases/latest)
- **macOS (.dmg):** [ResaleAI.dmg](https://github.com/FLEYZEN-web/StatsAI/releases/download/v1.4/ResaleAI.dmg)
- **Windows Installer (.exe):** [ResaleAI-Setup-1.4.0.exe](https://github.com/FLEYZEN-web/StatsAI/releases/download/v1.4/ResaleAI-Setup-1.4.0.exe)
- **Windows Portable (.exe):** [ResaleAI-Portable-1.4.0.exe](https://github.com/FLEYZEN-web/StatsAI/releases/download/v1.4/ResaleAI-Portable-1.4.0.exe)

## Возможности

- **Glass Admin Dashboard V2:** светлая и тёмная темы, плавный рост чисел и графиков с `0` (с поддержкой системной настройки `Reduce Motion`), столбчатая диаграмма по месяцам, кольцевая диаграмма структуры доходов и таблица с фильтрами.
- **Гибкие источники дохода:** раздел **Resale (Флиппинг)** встроен у всех, а дополнительные направления (фриланс, услуги, смены, ивенты и т. д.) каждый пользователь добавляет сам.
- **Валюта и язык:** переключение валюты (`₴ UAH` / `$ USD` / `€ EUR`) и языка интерфейса (`RU` / `UA` / `EN`) в настройках с согласованными датами и названиями месяцев.
- **Быстрый старт:** на пустом дашборде доступна карточка онбординга с кнопками создания первой сделки, добавления источника дохода и загрузки обезличенного демо-профиля.
- **Экспорт и импорт данных:** JSON-профили схемы `v1–v4` (образец — `Profiles/Demo_Profile.json`) и экспорт в CSV с разделением текстовых и числовых ячеек (защита текстовых ячеек от инъекции формул без искажения отрицательных чисел).

## Сборка и тестирование

### В Xcode
1. Откройте `ResaleAI.xcodeproj` в Xcode 16.0+.
2. Выберите схему **ResaleAI** и нажмите `⌘R` (запуск) или `⌘U` (тесты).

### Из терминала
```bash
# Сборка Release
xcodebuild build -project ResaleAI.xcodeproj -scheme ResaleAI -configuration Release CODE_SIGNING_ALLOWED=NO

# Юнит-тесты (ResaleAITests)
xcodebuild test -project ResaleAI.xcodeproj -scheme ResaleAI -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO

# Статический анализатор
xcodebuild analyze -project ResaleAI.xcodeproj -scheme ResaleAI -configuration Debug CODE_SIGNING_ALLOWED=NO
```

## Сборка DMG и релиз

### Локальный DMG (для личного тестирования)
```bash
./scripts/build_release_dmg.sh --local
```
Образ создаётся в `release/ResaleAI.dmg` во временной изолированной директории (`mktemp -d`).

### Публичный подписанный и нотаризованный релиз (строгий режим)
Для публичной раздачи используйте режим `--release` (подпись Developer ID, нотаризация `notarytool`, `stapler` и строгая проверка `spctl` обязательны — при любой ошибке сборка завершается с ошибкой):

```bash
DEVELOPER_ID="Developer ID Application: Your Name (TEAM_ID)" \
NOTARY_PROFILE="ResaleAI-Notary" \
./scripts/build_release_dmg.sh --release --expected-version 1.4
```

В GitHub Actions настроен workflow [.github/workflows/release.yml](.github/workflows/release.yml) с защищённым окружением `production-release` и GitHub Secrets (секреты Apple не хранятся в репозитории).

## Версия для Windows

В папке [windows/](windows/) находится порт **ResaleAI для Windows** на стеке **Electron + Vite + React + TypeScript** с тем же дизайном **Glass Admin Dashboard V2**, полной поддержкой всех разделов (`Dashboard`, `Resale`, `IT`, `Event DJ`, `Waiter`, `SideJobs`, `CustomStreams`, `Settings`), 100% офлайн-хранилищем и полной совместимостью JSON-профилей `v1–v4` с macOS-версией.

### Локальная разработка и тесты
```bash
cd windows
npm install
npm test        # юнит-тесты (Vitest)
npm run dev     # превью интерфейса в браузере
npm run build   # проверка типов + сборка renderer и Electron main/preload
```

### Сборка `.exe` установщика и Portable-версии
- На Windows локально: `cd windows && npm run dist:win` (результат в `windows/release/`: `ResaleAI-Setup-1.4.0.exe` и `ResaleAI-Portable-1.4.0.exe`).
- Автоматически в облаке: workflow [.github/workflows/windows-release.yml](.github/workflows/windows-release.yml) запускается на `windows-latest` при пуше тега `v*` или вручную через **Actions → Release Windows EXE → Run workflow** (готовые `.exe` доступны в Artifacts).

## Документация

- [Лицензия (MIT)](LICENSE)
- [Политика приватности](PRIVACY.md)
- [Политика безопасности](SECURITY.md)
- [Руководство для контрибьюторов](CONTRIBUTING.md)
