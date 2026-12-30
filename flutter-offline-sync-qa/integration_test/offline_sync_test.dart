import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_offline_sync_qa/main.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('offline visit persists and sync status is observable', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    await tester.pumpWidget(const OfflineSyncApp());
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('patient-name')),
      'Offline Fiction',
    );
    await tester.enterText(
      find.byKey(const Key('visit-note')),
      'Created on device',
    );
    await tester.tap(find.byKey(const Key('save-visit')));
    await tester.pumpAndSettle();

    expect(find.textContaining('Offline Fiction'), findsOneWidget);
    expect(find.textContaining('unsynced'), findsOneWidget);

    await tester.tap(find.byKey(const Key('sync-pending')));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();

    expect(find.textContaining('synced'), findsOneWidget);
  });
}
