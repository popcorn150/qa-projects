import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  runApp(const OfflineSyncApp());
}

enum VisitStatus { unsynced, syncing, synced, failed }

class Visit {
  Visit({
    required this.idempotencyKey,
    required this.workerName,
    required this.patientName,
    required this.note,
    required this.createdAt,
    required this.status,
  });

  final String idempotencyKey;
  final String workerName;
  final String patientName;
  final String note;
  final DateTime createdAt;
  VisitStatus status;

  Map<String, dynamic> toJson() => {
    'idempotencyKey': idempotencyKey,
    'workerName': workerName,
    'patientName': patientName,
    'note': note,
    'createdAt': createdAt.toIso8601String(),
    'status': status.name,
  };

  factory Visit.fromJson(Map<String, dynamic> json) => Visit(
    idempotencyKey: json['idempotencyKey'] as String,
    workerName: json['workerName'] as String,
    patientName: json['patientName'] as String,
    note: json['note'] as String,
    createdAt: DateTime.parse(json['createdAt'] as String),
    status: VisitStatus.values.byName(json['status'] as String),
  );
}

class VisitRepository {
  VisitRepository(this.preferences);

  final SharedPreferences preferences;
  static const storageKey = 'fictional_visits';

  List<Visit> loadVisits() {
    final encoded = preferences.getStringList(storageKey) ?? <String>[];
    return encoded
        .map((item) => Visit.fromJson(jsonDecode(item) as Map<String, dynamic>))
        .toList();
  }

  Future<void> saveVisits(List<Visit> visits) {
    final encoded = visits.map((visit) => jsonEncode(visit.toJson())).toList();
    return preferences.setStringList(storageKey, encoded);
  }

  Future<void> clear() => preferences.remove(storageKey);
}

class MockSyncService {
  MockSyncService({required this.failNextRequest});

  bool failNextRequest;
  bool online = true;
  final Set<String> acceptedKeys = <String>{};

  Future<bool> submit(Visit visit) async {
    await Future<void>.delayed(const Duration(milliseconds: 350));
    if (!online) return false;
    if (failNextRequest) {
      failNextRequest = false;
      return false;
    }
    return acceptedKeys.add(visit.idempotencyKey);
  }
}

class OfflineSyncApp extends StatelessWidget {
  const OfflineSyncApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Offline Visit QA',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.teal),
        useMaterial3: true,
      ),
      home: const VisitHomePage(),
    );
  }
}

class VisitHomePage extends StatefulWidget {
  const VisitHomePage({super.key});

  @override
  State<VisitHomePage> createState() => _VisitHomePageState();
}

class _VisitHomePageState extends State<VisitHomePage> {
  final workerController = TextEditingController(text: 'Field Fiction');
  final patientController = TextEditingController();
  final noteController = TextEditingController();
  final syncService = MockSyncService(failNextRequest: false);

  VisitRepository? repository;
  List<Visit> visits = <Visit>[];
  bool showValidationError = false;

  @override
  void initState() {
    super.initState();
    _initialize();
  }

  Future<void> _initialize() async {
    final preferences = await SharedPreferences.getInstance();
    repository = VisitRepository(preferences);
    setState(() {
      visits = repository!.loadVisits();
    });
  }

  Future<void> _saveVisit() async {
    final worker = workerController.text.trim();
    final patient = patientController.text.trim();
    final note = noteController.text.trim();
    setState(() => showValidationError = worker.isEmpty || patient.isEmpty);
    if (worker.isEmpty || patient.isEmpty) return;

    final visit = Visit(
      idempotencyKey: 'visit-${DateTime.now().microsecondsSinceEpoch}',
      workerName: worker,
      patientName: patient,
      note: note,
      createdAt: DateTime.now(),
      status: VisitStatus.unsynced,
    );
    setState(() => visits.insert(0, visit));
    await repository?.saveVisits(visits);
    patientController.clear();
    noteController.clear();
  }

  Future<void> _syncVisit(Visit visit) async {
    setState(() => visit.status = VisitStatus.syncing);
    await repository?.saveVisits(visits);
    final accepted = await syncService.submit(visit);
    setState(
      () => visit.status = accepted ? VisitStatus.synced : VisitStatus.failed,
    );
    await repository?.saveVisits(visits);
  }

  Future<void> _syncPending() async {
    for (final visit
        in visits
            .where(
              (item) =>
                  item.status == VisitStatus.unsynced ||
                  item.status == VisitStatus.failed,
            )
            .toList()) {
      await _syncVisit(visit);
    }
  }

  Future<void> _clearVisits() async {
    await repository?.clear();
    setState(() => visits.clear());
  }

  @override
  void dispose() {
    workerController.dispose();
    patientController.dispose();
    noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Offline Visit QA'),
        actions: [
          IconButton(
            key: const Key('toggle-online'),
            tooltip: syncService.online ? 'Go offline' : 'Go online',
            onPressed: () {
              setState(() => syncService.online = !syncService.online);
            },
            icon: Icon(syncService.online ? Icons.cloud : Icons.cloud_off),
          ),
          IconButton(
            key: const Key('fail-next-sync'),
            tooltip: 'Fail next sync',
            onPressed: () {
              setState(() => syncService.failNextRequest = true);
            },
            icon: const Icon(Icons.warning_amber),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            syncService.online ? 'Network: Online' : 'Network: Offline',
            key: const Key('network-status'),
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('worker-name'),
            controller: workerController,
            decoration: const InputDecoration(
              labelText: 'Worker name',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('patient-name'),
            controller: patientController,
            decoration: const InputDecoration(
              labelText: 'Fictional patient name',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('visit-note'),
            controller: noteController,
            decoration: const InputDecoration(
              labelText: 'Visit note',
              border: OutlineInputBorder(),
            ),
          ),
          if (showValidationError)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              key: Key('validation-error'),
              child: Text(
                'Worker and patient names are required',
                style: TextStyle(color: Colors.red),
              ),
            ),
          const SizedBox(height: 12),
          FilledButton(
            key: const Key('save-visit'),
            onPressed: _saveVisit,
            child: const Text('Save visit offline'),
          ),
          const SizedBox(height: 8),
          FilledButton(
            key: const Key('sync-pending'),
            onPressed: _syncPending,
            child: const Text('Sync pending visits'),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            key: const Key('clear-visits'),
            onPressed: _clearVisits,
            child: const Text('Clear visits'),
          ),
          const Divider(),
          ...visits.map(
            (visit) => Card(
              key: Key(visit.idempotencyKey),
              child: ListTile(
                title: Text(visit.patientName),
                subtitle: Text(
                  '${visit.workerName} • ${visit.status.name}\n${visit.note}',
                ),
                trailing: visit.status == VisitStatus.failed
                    ? IconButton(
                        key: Key('retry-${visit.idempotencyKey}'),
                        tooltip: 'Retry visit',
                        onPressed: () => _syncVisit(visit),
                        icon: const Icon(Icons.refresh),
                      )
                    : null,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
