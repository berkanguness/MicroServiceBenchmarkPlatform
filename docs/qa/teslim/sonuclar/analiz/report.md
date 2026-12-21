# k6 test report

Failed, incomplete, safety-stopped and metadata-invalid runs remain listed but are excluded from comparison aggregates.
CPU core-second and RAM MiB-second per success are estimates from interpolated Docker stats. Docker RX+TX is estimated total container traffic, not protocol payload. Missing coverage is not zero.

Percentiles are per-run values; S8 uses phase-tagged percentiles because whole-run values combine distinct phases. Resource-normalized values require valid same-phase container counter pairs.

## S1 / capacity / 50 VU / 120s

Valid completed runs: 9; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 16d41c805b4543c89c6193b6cb39c92d | completed; review approval/metadata | 11802 / 11802 | 0% | 10 / 11 / 14 | 98.35 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6724 | 25% / 3 | 0 / 0 | 0 / 0 | 46.113 (6 samples; readiness only) | 0.001 | 8.391 | 8473.14 |
| graphql | 932e8252046043b7a3db606c9de31acf | completed; review approval/metadata | 11800 / 11800 | 0% | 11 / 13 / 16 | 98.333 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6739 | 20% / 0 | 0 / 0 | 0 / 0 | 46.583 (6 samples; readiness only) | 0.001 | 8.392 | 8474.576 |
| grpc | 880e031686ac4c3fbb1937116b54f237 | completed; review approval/metadata | 11800 / 11800 | 0% | 11 / 14 / 39 | 98.333 | — | — | — | — (gRPC connect; connection attempts only) | 6536 | 20% / 3 | 2 / 0 | 0 / 0 | 42.531 (6 samples; readiness only) | 0.001 | 8.377 | 0 |
| graphql | 6510403f150149a7aad04e0eabe76a70 | completed; review approval/metadata | 11800 / 11800 | 0% | 10 / 11 / 14 | 98.333 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6525 | 37% / 3459 | 2 / 0 | 0 / 0 | 45.609 (6 samples; readiness only) | 0.001 | 8.394 | 8474.576 |
| grpc | 4fba58472c3642dab17609b1e68e83ad | completed; review approval/metadata | 11797 / 11797 | 0% | 10 / 11 / 16 | 98.308 | — | — | — | — (gRPC connect; connection attempts only) | 6678 | 27% / 0 | 0 / 0 | 0 / 0 | 42.877 (6 samples; readiness only) | 0.001 | 8.381 | 0 |
| rest | 36c331f77a604a7cbeb42a4cc53033f3 | completed; review approval/metadata | 11810 / 11810 | 0% | 10 / 11 / 13 | 98.417 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6744 | 25% / 0 | 0 / 0 | 0 / 0 | 44.416 (6 samples; readiness only) | 0.001 | 8.391 | 3006.645 |
| grpc | 1828666abd5947fe9c86a1c5237c61f7 | completed; review approval/metadata | 11795 / 11795 | 0% | 10 / 11 / 15 | 98.292 | — | — | — | — (gRPC connect; connection attempts only) | 6705 | 24% / 3 | 0 / 0 | 0 / 0 | 42.335 (6 samples; readiness only) | 0.001 | 8.384 | 0 |
| rest | f5855b3e00e944cfaee52b087be3fd68 | completed; review approval/metadata | 11840 / 11840 | 0% | 9 / 10 / 12 | 98.667 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6692 | 22% / 0 | 7 / 0 | 0 / 0 | 44.404 (6 samples; readiness only) | 0.001 | 8.373 | 8445.946 |
| graphql | 68f245bb7a5644c3a9ecd34d761f4700 | completed; review approval/metadata | 11761 / 11761 | 0% | 10 / 11 / 14 | 98.008 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6653 | 57% / 0 | 0 / 0 | 0 / 0 | 44.777 (6 samples; readiness only) | 0.001 | 8.424 | 0 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 10 / 9–10 | 11 / 10–11 | 0.577 / 5.413% | 13 / 12–14 | 1 / 7.692% | 98.417 / 98.35–98.667 | 0.167 / 0.17% |
| graphql | 3 | 10 / 10–11 | 11 / 11–13 | 1.155 / 9.897% | 14 / 14–16 | 1.155 / 7.873% | 98.333 / 98.008–98.333 | 0.188 / 0.191% |
| grpc | 3 | 10 / 10–11 | 11 / 11–14 | 1.732 / 14.434% | 16 / 15–39 | 13.577 / 58.187% | 98.308 / 98.292–98.333 | 0.021 / 0.021% |
![S1 / capacity / 50 VU / 120s latency chart](./latency-1.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S2 / capacity / 50 VU / 120s

Valid completed runs: 6; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| graphql | 91e71124d09746bea86c0a15f5030805 | completed; review approval/metadata | 17216 / 17216 | 0% | 494 / 546 / 699.85 | 143.467 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6339 | 40% / 45920 | 14 / 0 | 0 / 0 | 46.308 (6 samples; readiness only) | 0.012 | 5.79 | 212823.626 |
| graphql | a93dfe2e408f404784b32ae29534ca46 | completed; review approval/metadata | 17367 / 17367 | 0% | 492 / 543 / 656.34 | 144.725 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6209 | 47% / 0 | 14 / 0 | 0 / 0 | 47.84 (6 samples; readiness only) | 0.013 | 5.741 | 216437.047 |
| graphql | 7450a2c1537943008d83422c7a550967 | completed; review approval/metadata | 17092 / 17092 | 0% | 498 / 565 / 774.36 | 142.433 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6494 | 47% / 0 | 17 / 0 | 0 / 0 | 50.761 (6 samples; readiness only) | 0.012 | 5.836 | 220846.625 |
| rest | 4713e496d7d343e889b9edc4e3616f6b | completed; review approval/metadata | 20362 / 20362 | 0% | 373 / 431.95 / 701.56 | 169.683 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6351 | 38% / 128 | 3 / 0 | 0 / 0 | 52.182 (6 samples; readiness only) | 0.004 | 4.886 | 209338.903 |
| rest | 8f71d8369e1649a2b1dc220e75bfc402 | completed; review approval/metadata | 19594 / 19594 | 0% | 379 / 438 / 763 | 163.283 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6388 | 37% / 7 | 0 / 0 | 0 / 0 | 47.285 (6 samples; readiness only) | 0.004 | 5.076 | 213228.886 |
| rest | 01ed8ef07001455e98f8226c9592e654 | completed; review approval/metadata | 18921 / 18921 | 0% | 367 / 453 / 868.8 | 157.675 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6472 | 47% / 7 | 1 / 0 | 0 / 0 | 48.246 (6 samples; readiness only) | 0.005 | 5.262 | 217153.851 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 373 / 367–379 | 438 / 431.95–453 | 10.837 / 2.458% | 763 / 701.56–868.8 | 84.595 / 10.876% | 163.283 / 157.675–169.683 | 6.009 / 3.674% |
| graphql | 3 | 494 / 492–498 | 546 / 543–565 | 11.93 / 2.164% | 699.85 / 656.34–774.36 | 59.685 / 8.404% | 143.467 / 142.433–144.725 | 1.148 / 0.8% |
![S2 / capacity / 50 VU / 120s latency chart](./latency-2.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S9 / arrival-rate / 50 VU / 120s

Valid completed runs: 9; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | adeda24bc8da416f9f649f6e047dbc39 | completed; review approval/metadata | 6000 / 6000 | 0% | 15 / 15 / 17 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6515 | 26% / 0 | 0 / 0 | 0 / 0 | 42.261 (6 samples; readiness only) | 0.003 | 16.802 | 206708.328 |
| graphql | 0ad7653123194fbfad0157115a64cfbf | completed; review approval/metadata | 6000 / 6000 | 0% | 15 / 16 / 18 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6502 | 40% / 0 | 0 / 0 | 0 / 0 | 42.068 (6 samples; readiness only) | 0.005 | 16.839 | 222406.061 |
| grpc | 4d7c0f4d80b240dc97035f122d83f6b3 | completed; review approval/metadata | 6000 / 6000 | 0% | 24 / 25 / 31 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (gRPC connect; connection attempts only) | 6390 | 26% / 3 | 1 / 0 | 0 / 0 | 41.38 (6 samples; readiness only) | 0.002 | 16.852 | 133333.333 |
| graphql | 69e074736a75443b97df2d3f4e1666b8 | completed; review approval/metadata | 6000 / 6000 | 0% | 16 / 18 / 24 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6326 | 31% / 0 | 0 / 0 | 0 / 0 | 42.296 (6 samples; readiness only) | 0.005 | 16.881 | 223037.494 |
| grpc | d302715005cf43c5852b430fb0129578 | completed; review approval/metadata | 6000 / 6000 | 0% | 23 / 25 / 29 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (gRPC connect; connection attempts only) | 6411 | 23% / 3 | 0 / 0 | 0 / 0 | 41.365 (6 samples; readiness only) | 0.002 | 16.888 | 122537.971 |
| rest | bac136a7c8b24489b518e77723e96eb7 | completed; review approval/metadata | 6000 / 6000 | 0% | 16 / 21.05 / 311.03 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6404 | 27% / 7 | 0 / 0 | 0 / 0 | 42.244 (6 samples; readiness only) | 0.003 | 16.904 | 206086.616 |
| grpc | b7400308e7484a67a7a9ecad0ff8f207 | completed; review approval/metadata | 6000 / 6000 | 0% | 23 / 25 / 28 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (gRPC connect; connection attempts only) | 6531 | 26% / 0 | 0 / 0 | 0 / 0 | 41.275 (6 samples; readiness only) | 0.002 | 16.921 | 133333.333 |
| rest | 7994bf8f195a45be853456897af5019a | completed; review approval/metadata | 6000 / 6000 | 0% | 15 / 17 / 32 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6501 | 28% / 3 | 0 / 0 | 0 / 0 | 42.082 (6 samples; readiness only) | 0.003 | 16.939 | 221716.401 |
| graphql | 775357afaec84629aa788ec1fac52883 | completed; review approval/metadata | 6000 / 6000 | 0% | 15 / 16 / 18 | 50 | 50 / 50 | 100% / deficit=0 / whole-run drops=— | — | — (HTTP TCP connecting; includes reuse zeros) | 6475 | 31% / 0 | 1 / 0 | 0 / 0 | 42.155 (6 samples; readiness only) | 0.005 | 16.977 | 205874.747 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 15 / 15–16 | 17 / 15–21.05 | 3.082 / 17.431% | 32 / 17–311.03 | 165.598 / 137.987% | 50 / 50–50 | 0 / 0% |
| graphql | 3 | 15 / 15–16 | 16 / 16–18 | 1.155 / 6.928% | 18 / 18–24 | 3.464 / 17.321% | 50 / 50–50 | 0 / 0% |
| grpc | 3 | 23 / 23–24 | 25 / 25–25 | 0 / 0% | 29 / 28–31 | 1.528 / 5.207% | 50 / 50–50 | 0 / 0% |
![S9 / arrival-rate / 50 VU / 120s latency chart](./latency-3.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S1 / spike / 50 VU / 120s

Valid completed runs: 9; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 67945697eb214a2aa29452cb6223e558 | completed; review approval/metadata | 47531 / 47531 | 0% | 9 / 10 / 13 | 396.092 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6361 | 38% / 3 | 6 / 0 | 0 / 0 | 53.213 (6 samples; readiness only) | 0.001 | 2.15 | 4207.78 |
| graphql | d9e372066d2b4b109f77a7aad34b4d8a | completed; review approval/metadata | 46951 / 46951 | 0% | 13 / 22 / 140.5 | 391.258 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6229 | 39% / 0 | 3 / 0 | 0 / 0 | 54.739 (6 samples; readiness only) | 0.001 | 2.205 | 4259.76 |
| grpc | c18d1b9da4c640a0bd8c73996859ebff | completed; review approval/metadata | 47475 / 47475 | 0% | 10 / 11 / 30.26 | 395.625 | — | — | — | — (gRPC connect; connection attempts only) | 6224 | 48% / 7 | 0 / 0 | 0 / 0 | 48.815 (6 samples; readiness only) | 0.001 | 2.173 | 4212.744 |
| graphql | a45b473d840442fdb9f9cf6ae132fbab | completed; review approval/metadata | 47383 / 47383 | 0% | 11 / 14 / 28 | 394.858 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6222 | 40% / 7 | 0 / 0 | 0 / 0 | 54.261 (6 samples; readiness only) | 0.001 | 2.186 | 4220.923 |
| grpc | aff7e9d4ed5d4130932a7e76722f0066 | completed; review approval/metadata | 47534 / 47534 | 0% | 9 / 10 / 21 | 396.117 | — | — | — | — (gRPC connect; connection attempts only) | 6283 | 43% / 0 | 4 / 0 | 0 / 0 | 46.76 (6 samples; readiness only) | 0.001 | 2.171 | 4207.515 |
| rest | 5ea729f6adc34471b102d60783c7305d | completed; review approval/metadata | 47595 / 47595 | 0% | 8 / 9 / 12 | 396.625 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6398 | 43% / 0 | 0 / 0 | 0 / 0 | 53.96 (6 samples; readiness only) | 0.001 | 2.176 | 4202.122 |
| grpc | 56777d9afb054646b67aa2a4bc5036a1 | completed; review approval/metadata | 46722 / 46722 | 0% | 10 / 20 / 253 | 389.35 | — | — | — | — (gRPC connect; connection attempts only) | 6289 | 47% / 0 | 0 / 0 | 0 / 0 | 46.583 (6 samples; readiness only) | 0.001 | 2.209 | 2140.319 |
| rest | ff4d93932e334dbe8615df35f608651a | completed; review approval/metadata | 47354 / 47354 | 0% | 12 / 16 / 47 | 394.617 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6274 | 42% / 0 | 0 / 0 | 0 / 0 | 53.487 (6 samples; readiness only) | 0.001 | 2.19 | 2111.754 |
| graphql | 1d1257faaef14de5ae7413c605864c5b | completed; review approval/metadata | 47450 / 47450 | 0% | 10 / 12 / 18 | 395.417 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6355 | 40% / 0 | 1 / 0 | 0 / 0 | 54.179 (6 samples; readiness only) | 0.001 | 2.179 | 6322.445 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 9 / 8–12 | 10 / 9–16 | 3.786 / 32.451% | 13 / 12–47 | 19.925 / 83.02% | 396.092 / 394.617–396.625 | 1.04 / 0.263% |
| graphql | 3 | 11 / 10–13 | 14 / 12–22 | 5.292 / 33.072% | 28 / 18–140.5 | 68.023 / 109.42% | 394.858 / 391.258–395.417 | 2.257 / 0.573% |
| grpc | 3 | 10 / 9–10 | 11 / 10–20 | 5.508 / 40.299% | 30.26 / 21–253 | 131.354 / 129.515% | 395.625 / 389.35–396.117 | 3.773 / 0.958% |
![S1 / spike / 50 VU / 120s latency chart](./latency-4.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S1 / high / 500 VU / 120s

Valid completed runs: 9; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | dd658fb3d5914c5a97da3bebd68f09cc | completed; review approval/metadata | 117997 / 117997 | 0% | 10 / 12 / 45 | 983.308 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6275 | 41% / 7 | 4 / 0 | 0 / 0 | 80.105 (6 samples; readiness only) | 0.001 | 0.881 | 4237.396 |
| graphql | 6d2d082f153f40c5a24b2fa8e1f4c7b9 | completed; review approval/metadata | 117374 / 117374 | 0% | 14 / 17 / 55 | 978.117 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6152 | 45% / 3 | 5 / 0 | 0 / 0 | 80.102 (6 samples; readiness only) | 0.001 | 0.883 | 5111.865 |
| grpc | 869f13e62ce44948a8d776014647ad8c | completed; review approval/metadata | 117259 / 117259 | 0% | 15 / 20 / 65 | 977.158 | — | — | — | — (gRPC connect; connection attempts only) | 6151 | 57% / 0 | 1 / 0 | 0 / 0 | 59.913 (6 samples; readiness only) | 0.001 | 0.881 | 3391.755 |
| graphql | c662d899d96d4dd78463800cd2916d0b | completed; review approval/metadata | 115970 / 115970 | 0% | 19 / 31 / 130.62 | 966.417 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6282 | 52% / 5785 | 10 / 0 | 0 / 0 | 79.27 (6 samples; readiness only) | 0.001 | 0.899 | 4630.491 |
| grpc | 15bfbb43b9c8457a8a7127e8eeef84df | completed; review approval/metadata | 117410 / 117410 | 0% | 13 / 20 / 53 | 978.417 | — | — | — | — (gRPC connect; connection attempts only) | 6309 | 53% / 3 | 8 / 0 | 0 / 0 | 58.462 (6 samples; readiness only) | 0.001 | 0.881 | 2555.149 |
| rest | 57b49962c8e74b60904916247e98fc95 | completed; review approval/metadata | 116954 / 116954 | 0% | 16 / 20 / 93 | 974.617 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6307 | 37% / 3 | 1 / 0 | 0 / 0 | 74.783 (6 samples; readiness only) | 0.001 | 0.889 | 3420.148 |
| grpc | 3dc7a7583e07475e898ddb7cdeede60b | completed; review approval/metadata | 117740 / 117740 | 0% | 11 / 14 / 35 | 981.167 | — | — | — | — (gRPC connect; connection attempts only) | 6382 | 54% / 916 | 4 / 0 | 0 / 0 | 55.797 (6 samples; readiness only) | 0.001 | 0.878 | 2547.987 |
| rest | 7b0a2382304f4bfcb612716d00480bd5 | completed; review approval/metadata | 117264 / 117264 | 0% | 16 / 23 / 62 | 977.2 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6335 | 40% / 105 | 2 / 0 | 0 / 0 | 77.096 (6 samples; readiness only) | 0.001 | 0.89 | 3411.107 |
| graphql | 1e9990a64b794ca5a72e2be44c6219a2 | completed; review approval/metadata | 117664 / 117664 | 0% | 13 / 16 / 43 | 980.533 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 6396 | 44% / 0 | 10 / 0 | 0 / 0 | 76.291 (6 samples; readiness only) | 0.001 | 0.89 | 5052.166 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 16 / 10–16 | 20 / 12–23 | 5.686 / 31.016% | 62 / 45–93 | 24.338 / 36.507% | 977.2 / 974.617–983.308 | 4.463 / 0.456% |
| graphql | 3 | 14 / 13–19 | 17 / 16–31 | 8.386 / 39.312% | 55 / 43–130.62 | 47.504 / 62.335% | 978.117 / 966.417–980.533 | 7.55 / 0.774% |
| grpc | 3 | 13 / 11–15 | 20 / 14–20 | 3.464 / 19.245% | 53 / 35–65 | 15.1 / 29.607% | 978.417 / 977.158–981.167 | 2.05 / 0.209% |
![S1 / high / 500 VU / 120s latency chart](./latency-5.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S2 / capacity / 50 VU / 120s

Valid completed runs: 2; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 1ab8b8082e794c688a15c87a8778d52c | completed; review approval/metadata | 22903 / 22903 | 0% | 299 / 328 / 571 | 190.858 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 3678 | 45% / 200 | 17 / 0 | 0 / 0 | 47.481 (6 samples; readiness only) | 0.005 | 4.15 | 213985.569 |
| graphql | 2b1c8317e1fa4ef89b406bdadb79bc2c | completed; review approval/metadata | 15367 / 15367 | 0% | 551.4 / 611 / 746.34 | 128.058 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 3427 | 66% / 139 | 19 / 2 | 0 / 0 | 45.167 (6 samples; readiness only) | 0.015 | 6.283 | 216445.076 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 1 | 299 / 299–299 | 328 / 328–328 | — / —% | 571 / 571–571 | — / —% | 190.858 / 190.858–190.858 | — / —% |
| graphql | 1 | 551.4 / 551.4–551.4 | 611 / 611–611 | — / —% | 746.34 / 746.34–746.34 | — / —% | 128.058 / 128.058–128.058 | — / —% |
![S2 / capacity / 50 VU / 120s latency chart](./latency-6.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S2b / capacity / 50 VU / 120s

Valid completed runs: 3; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| graphql | 95b88e57cca74469be7d54be366c317c | completed; review approval/metadata | 28688 / 28688 | 0% | 304.3 / 322 / 416 | 239.067 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 3396 | 51% / 188 | 20 / 1 | 0 / 0 | 51.827 (6 samples; readiness only) | 0.008 | 3.441 | 141633.421 |
| graphql | 6c0d35cd760647a59497933fdb67ae78 | completed; review approval/metadata | 29131 / 29131 | 0% | 302 / 315 / 404 | 242.758 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 3220 | 48% / 67 | 16 / 0 | 0 / 0 | 49.911 (6 samples; readiness only) | 0.008 | 3.393 | 140992.066 |
| graphql | 9a60796a34a54466bba7dc029300d00d | completed; review approval/metadata | 30125 / 30125 | 0% | 300 / 313 / 402 | 251.042 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 3419 | 43% / 3 | 16 / 1 | 0 / 0 | 50.476 (6 samples; readiness only) | 0.008 | 3.292 | 144055.098 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| graphql | 3 | 302 / 300–304.3 | 315 / 313–322 | 4.726 / 1.492% | 404 / 402–416 | 7.572 / 1.859% | 242.758 / 239.067–251.042 | 6.132 / 2.51% |
![S2b / capacity / 50 VU / 120s latency chart](./latency-7.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

## S1 / s1-200 / 200 VU / 120s

Valid completed runs: 9; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.

| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | Estimated CPU core-s / success | Estimated RAM MiB-s / success | Estimated Docker RX+TX bytes / success |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 9f43db558bd24927a44977f68e0a677c | completed; review approval/metadata | 47230 / 47230 | 0% | 10 / 12 / 16 | 393.583 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5111 | 31% / 0 | 0 / 0 | 0 / 0 | 57.436 (6 samples; readiness only) | 0.001 | 2.109 | 4234.597 |
| graphql | 5883e2db61ba4af381600c78d5d57312 | completed; review approval/metadata | 47200 / 47200 | 0% | 11 / 14 / 20 | 393.333 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5421 | 39% / 117 | 11 / 0 | 0 / 0 | 55.824 (6 samples; readiness only) | 0.001 | 2.115 | 4237.288 |
| grpc | 27a62ffa2ae34d6ea482e1dbb58b9a56 | completed; review approval/metadata | 47083 / 47083 | 0% | 12 / 17 / 49 | 392.358 | — | — | — | — (gRPC connect; connection attempts only) | 5666 | 33% / 0 | 0 / 0 | 0 / 0 | 47.716 (6 samples; readiness only) | 0.001 | 2.116 | 2123.909 |
| graphql | 764c7c5492654ed2a6e62303a9d8f143 | completed; review approval/metadata | 47085 / 47085 | 0% | 13 / 17 / 29 | 392.375 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5741 | 29% / 3 | 1 / 0 | 0 / 0 | 56.765 (6 samples; readiness only) | 0.001 | 2.122 | 4247.637 |
| grpc | 8dc68ccf65574bb78358fcc332389699 | completed; review approval/metadata | 47176 / 47176 | 0% | 10 / 12 / 20 | 393.133 | — | — | — | — (gRPC connect; connection attempts only) | 5743 | 32% / 0 | 3 / 0 | 0 / 0 | 48.283 (6 samples; readiness only) | 0.001 | 2.113 | 2119.722 |
| rest | 332baa0a216a485d93e800b93d6f44dd | completed; review approval/metadata | 46963 / 46963 | 0% | 13 / 19 / 63 | 391.358 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5783 | 31% / 4481 | 0 / 0 | 0 / 0 | 54.4 (6 samples; readiness only) | 0.001 | 2.128 | 4258.672 |
| grpc | 814b26fb8a6b42fb910ce2baa76a7565 | completed; review approval/metadata | 46850 / 46850 | 0% | 13 / 29 / 94 | 390.417 | — | — | — | — (gRPC connect; connection attempts only) | 5698 | 39% / 0 | 0 / 0 | 0 / 0 | 48.282 (6 samples; readiness only) | 0.001 | 2.129 | 2134.472 |
| rest | fe9d3d64f03e4f4882c7c3f8b8ae8c62 | completed; review approval/metadata | 47250 / 47250 | 0% | 10 / 12 / 20 | 393.75 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5656 | 25% / 3 | 0 / 0 | 0 / 0 | 57.097 (6 samples; readiness only) | 0.001 | 2.115 | 4232.804 |
| graphql | 0355591ba8f2443e8e8b31269440e6e4 | completed; review approval/metadata | 47063 / 47063 | 0% | 12 / 15 / 30 | 392.192 | — | — | — | — (HTTP TCP connecting; includes reuse zeros) | 5715 | 31% / 0 | 11 / 0 | 0 / 0 | 56.861 (6 samples; readiness only) | 0.001 | 2.133 | 4249.623 |

### Tekrarlar arası değişkenlik

| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| rest | 3 | 10 / 10–13 | 12 / 12–19 | 4.041 / 28.196% | 20 / 16–63 | 26.058 / 78.963% | 393.583 / 391.358–393.75 | 1.335 / 0.34% |
| graphql | 3 | 12 / 11–13 | 15 / 14–17 | 1.528 / 9.962% | 29 / 20–30 | 5.508 / 20.915% | 392.375 / 392.192–393.333 | 0.613 / 0.156% |
| grpc | 3 | 12 / 10–13 | 17 / 12–29 | 8.737 / 45.191% | 49 / 20–94 | 37.287 / 68.627% | 392.358 / 390.417–393.133 | 1.399 / 0.357% |
![S1 / s1-200 / 200 VU / 120s latency chart](./latency-8.svg)


> Benchmark grouping does not itself establish approval, causal attribution or statistical significance.

