# P8 — image digests (`origin/main` `70fffc0`)

Resolved 2026-12-18 13:56Z with `docker buildx imagetools inspect <image>` (registry index / manifest-list digest, the
value a `@sha256:` pin takes). `REPRODUCED`.

| Where (file:line) | Image as written | Resolved digest (registry, 2026-12-18) | Pinned? |
|---|---|---|---|
| `docker-compose.yml:3` (postgres) | `postgres:17-alpine` | `sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325` (PostgreSQL 17.12, Alpine 3.25.1) | **no** — floating tag (minor + Alpine) |
| `docker-compose.yml:89` (k6) | `grafana/k6:2.3.0` | `sha256:2dd4756ec6e14e62778916e1eb850108e4b499304c02df56760fa0bdb0fba0b8` | **no** — version tag, no digest |
| `docker-compose.yml:104` (prometheus) | `prom/prometheus:v3.0.0` | `sha256:3b9b2a15d376334da8c286d995777d3b9315aa666d2311170ada6059a517b74f` | **no** — version tag, no digest |
| `docker-compose.yml:119` (cadvisor) | `ghcr.io/google/cadvisor:v0.61.1` | `sha256:4929b70e82079d001d0028b85d6a4dd25ad4666b719455c9542b983489963916` | **no** — version tag, no digest |
| `docker-compose.yml:139` (grafana) | `grafana/grafana:11.3.0` | `sha256:a0f881232a6fb71a0554a47d0fe2203b6888fe77f4cefb7ea62bed7eb54e13c3` | **no** — version tag, no digest |
| `services/LabResultService/Dockerfile:2`, `services/PatientService/Dockerfile:2` (build stage) | `eclipse-temurin:21-jdk` | `sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d` | **no** — floating tag (21.x patch + OS) |
| `services/LabResultService/Dockerfile:15`, `services/PatientService/Dockerfile:13` (runtime stage) | `eclipse-temurin:21-jre` | `sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b` | **no** — floating tag (21.x patch + OS) |
| `frontend/Dockerfile:2` (build stage) | `node:22-alpine` | `sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400` | **no** — floating tag |
| `frontend/Dockerfile:12` | `nginx:1.27-alpine` | `sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10` | **no** — floating tag (patch + Alpine) |
| `docker-compose.yml` `lab-result-service`, `patient-service`, `frontend` | built locally (`build:`), no `image:` | — (the P8 LabResultService build: image id `sha256:1d2308ddbc7b557ef84e71aae52fd5981a162da90201daa5677bb7a56e2c9513`, linux/arm64; a local build id, not a registry digest) | n/a |

No image uses `:latest`, and **none is pinned by digest**.

## Drift observed in this session (why pinning matters)
- `eclipse-temurin:21-jre`: the P8 image build (13:40Z) used the locally cached index
  `sha256:0b99b3376fbb50dbf9c0af8535fdd5b8eb0d3fdfc8b1e4967f383b6919f6901a` (platform images built 2026-12-02,
  Temurin 21.0.13+9, Ubuntu 26.04.1), while the registry tag now resolves to `sha256:29a28010…bd6b`. Two machines
  building the same commit can get different JREs/OS layers.
- `postgres:17-alpine`: the locally cached tag was PostgreSQL **17.11** (image created 2026-10-21); `docker compose pull`
  in this session moved it to **17.12** (`sha256:84962f84…c325`). Earlier phases' Testcontainers runs on this machine
  used 17.11; the P8 artefacts (EXPLAIN, full verify, payload table, final `verify`) used 17.12.

## Proposal for DevOps (Doruk) — not applied here (Backend A does not edit compose or Dockerfiles)
Pin every image by digest, keeping the tag for readability, e.g.
`image: postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325` and
`FROM eclipse-temurin:21-jre@sha256:<chosen digest> AS runtime`, using the digests above (or fresher ones resolved on the
day of the freeze), and record the chosen PostgreSQL minor (contract §12 Q9). The Testcontainers tag in the ITs
(`postgres:17-alpine`) should then use the same digest so tests and benchmark run on one PostgreSQL build.
