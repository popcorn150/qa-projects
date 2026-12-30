# Flutter Offline & Sync QA

A small Flutter app for practicing offline visit persistence and synchronization QA with fictional healthcare records.

## Features

- Save fictional field visits locally
- Survive app restarts through shared preferences
- Switch between simulated online and offline states
- Force a sync failure
- Retry failed syncs
- Prevent duplicate delivery using idempotency keys
- Show unsynced, syncing, synced, and failed states

This is a QA portfolio project, not a production healthcare or synchronization system.

## Requirements

- Flutter 3.47 or newer
- Dart 3.13 or newer
- Android SDK for Android builds
- Chrome for web verification
- A physical Android device only for real-device testing

## Run locally

```powershell
cd flutter-offline-sync-qa
flutter pub get
flutter run -d chrome
```

For Android:

```powershell
flutter devices
flutter run -d <device-id>
```

The app uses shared preferences for local persistence. The Android debug build was successfully installed and relaunched on a TECNO BG6 running Android 13. Full real-device UI and integration-test coverage has not yet been verified.

## Workflow

1. Enter a fictional patient name and visit note.
2. Save the visit while offline or online.
3. Confirm the visit remains listed after an app restart.
4. Use **Sync pending visits** to submit unsynced visits.
5. Use **Fail next sync** to test failure recovery.
6. Use the retry icon or sync button to recover a failed visit.
7. Use **Clear visits** to remove test data.

## Test commands

```powershell
flutter test
flutter analyze
flutter test integration_test/offline_sync_test.dart
flutter build apk --debug
```

Integration tests can also be started on a real Android device:

```powershell
flutter test integration_test/offline_sync_test.dart -d <device-id>
```

## Test coverage

- Offline fictional visit creation
- Required-field validation
- Sync failure and retry
- Idempotency-key duplicate prevention
- Shared-preferences persistence
- Android integration test entry point

## Actual validation

Verified on 2026-12-30:

- `flutter analyze`: no issues found
- `flutter test`: 4 tests passed
- `flutter build apk --debug`: succeeded
- Android APK: `build/app/outputs/flutter-apk/app-debug.apk`
- Chrome integration-test launch: not supported by Flutter integration_test
- Real Android device: TECNO BG6, Android 13 (API 33), package installed and relaunched successfully

## Device testing

Android real-device installation was performed on a TECNO BG6 running Android 13 (API 33).
The package was installed and relaunched successfully.

iOS real-device testing has not been performed. Android UI workflow testing should be documented separately with the exact scenarios and outcomes exercised on the phone.

## Limitations

- The sync endpoint is an in-app mock service
- Shared preferences are used instead of SQLite
- No real backend or network outage detection
- iOS real-device testing has not been performed
- Android integration-test execution and the complete manual workflow test have not yet been documented
- All person and patient names are fictional
