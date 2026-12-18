# P8 — manual client-abort check, REST + GraphQL (Backend A)

Source: `docs/backend-a/implementation-contract.md` §10 row P8 (1), R8, §7.4. gRPC leg (Backend B):
[`../../backend-b/p8-grpc-client-abort.md`](../../backend-b/p8-grpc-client-abort.md).

## Environment
- Date (UTC): 2026-12-18T13:44:51Z – 13:46:30Z
- Commit: `70fffc0` (`origin/main`); image built with compose, `build.git.sha = 70fffc00ba9b3e1b67945182cd56a04e6f3238c2`
- `bench,seed`, `APP_DATASET_VERIFY_MODE=full` (passed at this startup), compose CPU/memory limits; only `postgres` and
  `lab-result-service` running, in an isolated compose project; host ports remapped (`8080` → `127.0.0.1:18480`,
  `8081` → `127.0.0.1:18481`)
- Service idle (no concurrent load). Before the check: one REST S2 and one GraphQL S2 request, both 200
  (118,970 B / 121,203 B).
- Client: curl 8.7.1 (macOS host). `s2.json` = the §7.2 S2 document, `{"query": …, "operationName": "S2",
  "variables": {"id": "1"}}`, 301 B.

## Commands (contract text, `<host>` = `127.0.0.1:18480`)
```
curl -s -o /dev/null --limit-rate 2k --max-time 1 http://127.0.0.1:18480/api/v1/patients/1/lab-history          # 20×
curl -s -o /dev/null --limit-rate 2k --max-time 1 -H 'Content-Type: application/json' -H 'Accept: application/json' \
     --data @s2.json http://127.0.0.1:18480/graphql                                                               # 20×
```
Server-side evidence from `GET :8081/actuator/prometheus` before, after each leg (+3 s) and after the next normal
request; logs from `docker logs --since 13:44:51Z`.

## Results

| Check | REST | GraphQL |
|---|---|---|
| Client: curl exit 28 | **20 / 20** | **20 / 20** |
| `lab_errors_total{protocol=<P>,code="CLIENT_ABORTED"}` before → after | 0.0 → **0.0** | 0.0 → 0.0 (no detection exists, §7.4) |
| WARN line in the window | none | none |
| ERROR / stack-trace lines in the window | 0 (the service logged no line at all in the window) | 0 |
| 5xx | none: `http_server_requests_seconds_count{status="200",uri="/api/v1/patients/{patientId}/lab-history"}` 1 → 21 → 22 | none: `{status="200",uri="/graphql"}` 1 → 21 → 22 |
| `hikaricp_connections_active` after | 0.0 | 0.0 |
| Next normal request | 200 | 200 |
| other `lab_errors_total` series | all 0.0 | all 0.0 |

The server counted every one of the 20 aborted requests as a completed `200 SUCCESS`: it finished writing each response
before the client gave up.

### Why REST shows no server-side abort (diagnosis, `INFERRED 85%`)
`RestExceptionHandler` records `CLIENT_ABORTED` only when writing the response throws a client-abort exception
(`DIRECT SOURCE` `adapter/rest/RestExceptionHandler.java:69-73`). A write only fails once the kernel buffers between
Tomcat and curl are full. The S2 body is 118,970 B; the service container's Linux TCP buffers alone allow far more
(`net.ipv4.tcp_wmem = 4096 16384 4194304`, `tcp_rmem = 4096 131072 6291456`, read in the container), and on Docker
Desktop the host port is a userspace proxy that reads the whole response from the container. So Tomcat's write completes
in milliseconds, the request ends as 200, and curl's slow read and timeout happen after the server is done.

Diagnostic repeat (not the contract run, `REPRODUCED`): the same REST command 20× from **inside** the service container
(`docker exec … curl … http://127.0.0.1:8080/…`, no Docker proxy): again 20 / 20 exit 28, `CLIENT_ABORTED{REST}` stayed
0.0, no WARN/ERROR, Hikari active 0. Loopback buffers absorb the body as well. The premise of the contract command
("the client disconnects mid-response") holds on the client side only.

## Verdicts (contract wording)
- **REST: not exercised.** Client-side evidence exists (20 × exit 28), but no server-side `CLIENT_ABORTED` increase and
  no WARN line, so the check does **not** pass. Side checks clean (no ERROR, no 5xx, Hikari active 0, next request 200).
- **GRAPHQL: not exercised server-side.** Client-side evidence 20 × exit 28; side checks clean (no ERROR, no 5xx,
  Hikari active 0, next request 200). No server-side detection exists for GraphQL (§7.4), as expected.

## Follow-up (proposal, owners in the contract §10 P8 note)
The REST abort path is covered by unit tests (`RestExceptionHandlerTest`, `PatientRestControllerTest`), but this manual
check cannot produce a server-side abort on an idle service with a 119 KB body. Options for A + QA (Azra): repeat the
REST command during the 200-VU stage (as the contract already allows for gRPC), or accept "not exercised" for REST in
the final report. Shrinking socket buffers or adding a slow endpoint would change the benchmarked system and is not
proposed.
