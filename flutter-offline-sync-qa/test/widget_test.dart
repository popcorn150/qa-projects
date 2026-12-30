import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_offline_sync_qa/main.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets('saves an offline fictional visit and persists it', (
    tester,
  ) async {
    await tester.pumpWidget(const OfflineSyncApp());
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('patient-name')),
      'Patient Fiction',
    );
    await tester.enterText(
      find.byKey(const Key('visit-note')),
      'Recorded offline',
    );
    await tester.tap(find.byKey(const Key('save-visit')));
    await tester.pumpAndSettle();

    expect(find.textContaining('Patient Fiction'), findsOneWidget);
    expect(find.textContaining('unsynced'), findsOneWidget);
  });

  testWidgets('shows required-field validation', (tester) async {
    await tester.pumpWidget(const OfflineSyncApp());
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('patient-name')), '');
    await tester.tap(find.byKey(const Key('save-visit')));
    await tester.pump();

    expect(find.byKey(const Key('validation-error')), findsOneWidget);
  });

  testWidgets('sync failure and retry change visit status', (tester) async {
    await tester.pumpWidget(const OfflineSyncApp());
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('patient-name')),
      'Retry Fiction',
    );
    await tester.tap(find.byKey(const Key('save-visit')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('fail-next-sync')));
    await tester.tap(find.byKey(const Key('sync-pending')));
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.textContaining('failed'), findsOneWidget);

    await tester.tap(find.byKey(const Key('sync-pending')));
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.textContaining('synced'), findsOneWidget);
  });

  test('mock sync rejects duplicates by idempotency key', () async {
    final service = MockSyncService(failNextRequest: false);
    final visit = Visit(
      idempotencyKey: 'same-visit',
      workerName: 'Field Fiction',
      patientName: 'Duplicate Fiction',
      note: 'Test',
      createdAt: DateTime.now(),
      status: VisitStatus.unsynced,
    );

    expect(await service.submit(visit), isTrue);
    expect(await service.submit(visit), isFalse);
  });
}
