# P8 — full dataset verification (contract §6.7, R6)

Date (UTC): 2026-12-18, 13:40–13:44. Operator: Backend A.

## Setup

| Item | Value |
|---|---|
| Source | `origin/main` `70fffc00ba9b3e1b67945182cd56a04e6f3238c2` |
| Service image | built by `docker compose build lab-result-service` (repo `docker-compose.yml` + `services/LabResultService/Dockerfile`, `GIT_SHA=70fffc0…`), image id `sha256:1d2308ddbc7b557ef84e71aae52fd5981a162da90201daa5677bb7a56e2c9513`, linux/arm64, Temurin 21.0.13+9 JRE on Ubuntu 26.04.1; `/actuator/info` `build.git.sha = 70fffc00ba9b3e1b67945182cd56a04e6f3238c2` |
| Database | `postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325`, PostgreSQL 17.12, fresh volume |
| Profiles / env | compose's own: `SPRING_PROFILES_ACTIVE=bench,seed`, compose `JAVA_TOOL_OPTIONS`, `cpus: 2`, `mem_limit: 1g`; plus `APP_DATASET_VERIFY_MODE=full` |
| Isolation | separate compose project (`-p ym491-p8`), container names and host ports overridden in a scratch override file (127.0.0.1 high ports only), torn down afterwards with `down -v --rmi local` |

## Positive run

Run 1, empty database (seed, then full verify in the same startup):

```
13:40:59.382Z INFO … LabResultServiceApplication : The following 2 profiles are active: "bench", "seed"
13:41:01.357Z INFO … FlywayExecutor              : Database: jdbc:postgresql://postgres:5432/labdb?reWriteBatchedInserts=true (PostgreSQL 17.12)
13:41:01.522Z INFO … DbMigrate                   : Successfully applied 1 migration to schema "public", now at version v1 (execution time 00:00.020s)
13:41:04.246Z INFO … LabResultServiceApplication : Started LabResultServiceApplication in 5.401 seconds (process running for 5.798)
13:41:05.613Z INFO … DatasetSeeder               : seeded 1000/10080/100800 rows in 1324 ms
13:41:05.723Z INFO … DatasetVerifier             : dataset verified (verify-mode=full) in 110 ms
```

Run 2, restart on the seeded volume (no seeding, verification only):

```
13:41:51.114Z INFO … DatasetSeeder               : dataset present, skipping seed
13:41:51.297Z INFO … DatasetVerifier             : dataset verified (verify-mode=full) in 181 ms
```

Container health after both runs: `healthy` (readiness gated on the runners, §6.7). `GET :8081/actuator/info` after run 1:

```json
{"name": "ym491", "generatorVersion": 1, "seed": 4912026, "patientCount": 1000, "reportCount": 10080, "itemCount": 100800,
 "checksumSha256": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
 "seededAt": "2026-12-18T13:41:04.292105Z", "present": true, "verifyMode": "full", "verifiedAt": "2026-12-18T13:41:05.723892333Z"}
```

What `full` compared (`seed.DatasetVerifier`, `DIRECT SOURCE` `DatasetVerifier.java` `verify()`): manifest
`generator_version`/`seed`/counts = expected, `count(*)` = manifest counts, then the §6.5 digest recomputed from every row
of `patient`, `lab_report`, `lab_test_item` (ordered by id) = `dataset_meta.checksum_sha256` **and** = the checksum of
`seed/dataset-v1.json` (`a6d4e0a7…dfd7d`). Any mismatch is a problem and fails startup. The log line above is only
written when the problem list is empty.

## Is it really full? (falsification)

1. **Every row is read** (`REPRODUCED`, `pg_stat_user_tables` deltas around one restart each):

   | Restart | `lab_test_item` seq_scan / seq_tup_read | idx_scan / idx_tup_fetch | `lab_report` idx_tup_fetch | `patient` idx_tup_fetch | Verifier log |
   |---|---|---|---|---|---|
   | `cheap` | +1 / +100,800 | +0 / +0 | +0 | +0 | `verified (verify-mode=cheap) in 14 ms` |
   | `full` | +1 / +100,800 | **+1 / +100,800** | **+10,080** | **+1,000** | `verified (verify-mode=full) in 178 ms` |

   `cheap` only counts; `full` additionally fetches all 100,800 items, 10,080 reports and 1,000 patients through
   their primary keys (the `order by id` digest scans).

2. **Negative control** (`REPRODUCED`): a throwaway copy `labdb_neg` (`CREATE DATABASE labdb_neg TEMPLATE labdb`) with
   one value changed (`UPDATE lab_test_item SET result_value = result_value + 0.01 WHERE id = 50000`: 139.3 → 139.31;
   counts and manifest untouched). The same image started against it (`DB_NAME=labdb_neg`):

   - `APP_DATASET_VERIFY_MODE=full` → startup fails, process exit code 1:
     ```
     13:43:31.721Z ERROR … o.s.boot.SpringApplication : Application run failed
     java.lang.IllegalStateException: Dataset verification failed (verify-mode=full): recomputed checksum 33ab80053fc7ba864631ee55a348e37e550832bfe63b1e9bd23c34fe5c439ad8 != dataset_meta checksum a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d; recomputed checksum 33ab80053fc7ba864631ee55a348e37e550832bfe63b1e9bd23c34fe5c439ad8 != /seed/dataset-v1.json checksum a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d
     ```
   - `APP_DATASET_VERIFY_MODE=cheap` on the same copy → `dataset verified (verify-mode=cheap) in 12 ms` (passes, as
     designed: cheap only checks the manifest and counts). This is why `full` is the gate before a measured campaign.

   The copy lived only in the disposable `ym491-p8` volume and was removed with it.

## Verdict

**PASSED** — the full digest of the seeded dataset equals both `dataset_meta` and `seed/dataset-v1.json`
(`a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d`), counts 1,000 / 10,080 / 100,800; a one-value
change makes `full` fail startup. Duration of the full verification: 110–181 ms (4 runs: 110, 181, 178, 173 ms);
seeding 1,324 ms.
