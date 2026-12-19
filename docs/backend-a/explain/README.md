# EXPLAIN (ANALYZE, BUFFERS) — P8 freeze (contract §5.7, R9)

Captured 2026-12-18 on the full seeded dataset (1,000 / 10,080 / 100,800 rows, checksum
`a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d`, `full` verify passed, see
[`../p8/dataset-verify.md`](../p8/dataset-verify.md)).

## Environment

| Item | Value |
|---|---|
| Image (as written in `docker-compose.yml`) | `postgres:17-alpine` |
| Image digest (index, pulled 2026-12-18) | `sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325` |
| `version()` | `PostgreSQL 17.12 on aarch64-unknown-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` |
| Server flags | compose's own: `max_connections=100`, `shared_buffers=256MB`; otherwise image defaults |
| Planner statistics | `ANALYZE` by the seeder and autovacuum after seeding ([`pg-env.txt`](pg-env.txt)) |
| Host | Docker Desktop on Apple silicon (linux/arm64); compose `cpus: 2`, `mem_limit: 1g` |

## Where the SQL comes from (not hand-written)

The service (`bench,seed` image built from `origin/main` `70fffc0`) answered REST `summary` and `lab-history` for
patients 1, 2 and 3 while PostgreSQL logged every statement (`log_min_duration_statement = 0`, set with
`ALTER SYSTEM` only for that window and reset afterwards). [`pg-statement-log.txt`](pg-statement-log.txt) is that log;
[`captured-statements.json`](captured-statements.json) is the distinct `(sql, parameters)` pairs extracted from its
`execute` lines. Each `patient-N.sql` replays exactly that text with `PREPARE q AS <logged sql>` and
`EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(<logged parameters>)`, so the plan is for the production text and the production
parameter list, including Hibernate's `in_clause_parameter_padding` (patient 1: 100 report ids padded to 128 parameters,
patient 3: 10 padded to 16). GraphQL and gRPC call the same `LabResultQueryService` methods and issue the same SQL
(`ProtocolEquivalenceIT` compares the JDBC-level SQL text across protocols).

## The five statements (`persistence.repository.LabReadRepository`)

| Id | Repository method | Used by | SQL shape |
|---|---|---|---|
| Q1 | `findPatient` | S1 + S2 | `… from patient p1_0 where p1_0.id=$1` |
| Q2 | `findLatestReport` | S1 | `… from lab_report … where patient_id=$1 order by created_at desc, id desc fetch first 1 rows only` |
| Q3 | `findItemsOfReport` | S1 | `… from lab_test_item … where report_id=$1 order by id` |
| Q4 | `findReports` | S2 | `… from lab_report … where patient_id=$1 order by created_at desc, id desc` |
| Q5 | `findItems` | S2 | `… from lab_test_item … where report_id in ($1…$n) order by report_id, id` |

Patient 2 has no reports, so the service stops before Q3 and Q5 (§5.3); they are not issued and therefore not
explained for patient 2.

## Results (run 2 = warm, the committed reference)

| Patient | Stmt | Plan node on the table | Index (leading column) | Rows | Buffers run 1 (cold) | Buffers run 2 (warm) | Exec ms run 2 |
|---|---|---|---|---|---|---|---|
| 1 | Q1 | Index Scan | `pk_patient` (`id`) | 1 | read=3 | hit=3 | 0.029 |
| 1 | Q2 | Limit → Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 1 | read=3 | hit=3 | 0.019 |
| 1 | Q3 | Index Scan | `ix_lab_test_item_report_id` (`report_id`) | 10 | read=3 | hit=3 | 0.012 |
| 1 | Q4 | Sort → Bitmap Heap Scan ← Bitmap Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 100 | hit=9 | hit=9 | 0.063 |
| 1 | Q5 | Sort → Bitmap Heap Scan ← Bitmap Index Scan | `ix_lab_test_item_report_id` (`report_id`) | 1,000 | hit=3 read=13 | hit=16 | 0.332 |
| 2 | Q1 | Index Scan | `pk_patient` (`id`) | 1 | read=3 | hit=3 | 0.021 |
| 2 | Q2 | Limit → Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 0 | read=2 | hit=2 | 0.019 |
| 2 | Q4 | Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 0 | hit=2 | hit=2 | 0.013 |
| 3 | Q1 | Index Scan | `pk_patient` (`id`) | 1 | read=3 | hit=3 | 0.027 |
| 3 | Q2 | Limit → Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 1 | read=3 | hit=3 | 0.023 |
| 3 | Q3 | Index Scan | `ix_lab_test_item_report_id` (`report_id`) | 10 | read=3 | hit=3 | 0.023 |
| 3 | Q4 | Index Scan | `ix_lab_report_patient_created` (`patient_id`) | 10 | hit=3 read=1 | hit=4 | 0.014 |
| 3 | Q5 | Index Scan | `ix_lab_test_item_report_id` (`report_id`) | 100 | hit=3 read=2 | hit=5 | 0.026 |

Buffers are the top plan node's execution buffers (planning buffers are listed separately in the files). The full
output, with planning time and every node, is in `patient-N-run1.txt` / `patient-N-run2.txt`.

**Warm vs cold.** Before run 1 of each patient the PostgreSQL container was restarted, so `shared_buffers` was empty
("cold" = cold shared buffers only; the OS page cache inside the Docker VM was not dropped, so `read` means "from the OS
cache", not from disk). Run 2 followed immediately in a fresh session and is fully `hit`. Within run 1, later
statements already find pages loaded by earlier ones (e.g. patient 1 Q4 reuses the `lab_report` pages Q2 read).
**Run 2 (warm) is the committed reference**: the whole dataset (≈20 MB) is memory-resident in a measured run (D5), so
the warm plan is the one a benchmark exercises. Both runs are committed.

**Generic plans.** pgjdbc switches to a server-side prepared statement after 5 executions (`prepareThreshold`), and
PostgreSQL may then use a generic plan. `patient-N-generic.txt` repeats every statement under
`plan_cache_mode = force_generic_plan`: every statement still uses the same index as above (patient 1 Q4 becomes a plain
Index Scan, Q5 stays a bitmap scan on `ix_lab_test_item_report_id`).

## §5.7 assertion (confirmed)

Leading columns from the catalogue (`pg_index.indkey[0]` → `pg_attribute.attname`, [`catalog-leading-columns.txt`](catalog-leading-columns.txt)):
`ix_lab_test_item_report_id` → `report_id`, `ix_lab_report_patient_created` → `patient_id`.

- Item queries (Q3, Q5): index access on `lab_test_item` through `ix_lab_test_item_report_id` (leading `report_id`) for
  patients 1 and 3, custom and generic plans. **Confirmed.**
- Report queries (Q2, Q4): index access on `lab_report` through `ix_lab_report_patient_created` (leading `patient_id`)
  for patients 1, 2 and 3, custom and generic plans. **Confirmed.**
- No sequential scan in any committed plan.
