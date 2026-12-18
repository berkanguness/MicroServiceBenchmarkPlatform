# Licence inventory — LabResultService + CommonProto (P8 freeze)

Generated 2026-12-18 from `origin/main` `70fffc0`. Rule (contract §9, CLAUDE.md): every dependency must be
Apache-2.0-compatible.

## Method
- **Resolved set** (`REPRODUCED`): `services/LabResultService/mvnw -f pom.xml -pl services/LabResultService,services/CommonProto -am dependency:list -Dsort=true -DoutputFile=target/deps-all.txt`
  (Boot 4.1.1 BOM, Maven 3.10.0 wrapper). Runtime = scopes `compile` + `runtime` (143 artefacts for LabResultService,
  14 for CommonProto, all 14 also in LabResultService's set). Test scope listed separately below.
- **Licence** (`REPRODUCED`): the `<licenses>` element of each resolved POM in the local repository; if the POM has none,
  the nearest parent POM that declares one (column "Licence declared in"). Names normalised to SPDX ids. The
  `license-maven-plugin` was tried first and abandoned (it hung for > 20 min resolving licence URLs).
- **Shipped set** (`REPRODUCED`): `BOOT-INF/lib` of the built `lab-result-service-0.0.1-SNAPSHOT.jar` (131 jars). It
  equals the runtime set minus 13 starter POM-only jars and the optional `lombok` (both excluded by Boot's repackage),
  plus `spring-boot-jarmode-tools-4.1.1.jar` (Apache-2.0, added by the repackage goal itself).

## Result
**No runtime dependency is incompatible with Apache-2.0.** 137 of 143 are Apache-2.0, MIT/MIT-0, BSD-2/3-Clause,
EDL-1.0 (a BSD-3-Clause licence) or CC0/BSD-2 (ASF Category A). Six need a note:

| Artefact | Declared | Status |
|---|---|---|
| `ch.qos.logback:logback-classic`, `logback-core` 1.5.38 | EPL-2.0 OR LGPL-2.1-only | used under **EPL-2.0** (weak copyleft, unmodified binary; ASF Category B). Boot's default logging. |
| `jakarta.annotation:jakarta.annotation-api` 3.0.0, `jakarta.transaction:jakarta.transaction-api` 2.0.1 | EPL-2.0 OR GPL-2.0-with-classpath-exception | used under **EPL-2.0** (Category B) |
| `jakarta.persistence:jakarta.persistence-api` 3.2.0 | EPL-2.0 OR EDL-1.0 | used under **EDL-1.0** (BSD-3-Clause) |
| `org.aspectj:aspectjweaver` 1.9.25.1 | EPL-2.0 | Category B; comes with `spring-boot-starter-data-jpa` |

Category B = may be shipped in binary form, unmodified, with its licence; nothing here is modified. `lombok` (MIT) is
compile-only and not shipped. `com.benchmark:common-proto` is our own module (repository `LICENSE`, Apache-2.0; its POM
inherits the `<licenses>` of `spring-boot-starter-parent`).

## Container base images
Digests: [`p8/image-digests.md`](p8/image-digests.md).

| Image (as written) | Used as | Digest (registry index, 2026-12-18) | Licence | Note |
|---|---|---|---|---|
| `eclipse-temurin:21-jdk` | LabResultService Dockerfile build stage (not shipped) | `sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d` | OpenJDK: GPL-2.0-with-classpath-exception; Ubuntu packages: various | build tool only |
| `eclipse-temurin:21-jre` | LabResultService runtime stage (**shipped**) | `sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b` (the local build used `sha256:0b99b3376fbb50dbf9c0af8535fdd5b8eb0d3fdfc8b1e4967f383b6919f6901a`, an older build of the same tag) | OpenJDK: **GPL-2.0 with Classpath Exception** (`REPRODUCED`: `/opt/java/openjdk/legal/java.base/LICENSE` in the image; Temurin-21.0.13+9); Ubuntu 26.04.1 base: various OS licences | **Not Apache-2.0**, flagged. Acceptable: the JRE is a separate program; the Classpath Exception lets our code run on it under any licence; the image is an aggregate (`INFERRED 90%`) |
| `postgres:17-alpine` | database (compose, Testcontainers) | `sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325` | PostgreSQL Licence (permissive, BSD/MIT-like) (`INFERRED 95%`, upstream; the image carries no COPYRIGHT file); Alpine 3.25.1 packages: various (musl MIT, BusyBox GPL-2.0) | separate server process, not linked; **BusyBox GPL-2.0 flagged** as an aggregate component, no obligation on our code (`INFERRED 90%`) |

Other images in `docker-compose.yml` (Prometheus, Grafana, cAdvisor, k6) and the frontend Dockerfile are DevOps/QA/
Frontend tooling, not part of LabResultService; their digests are in `p8/image-digests.md`. Grafana is AGPL-3.0
(`INFERRED 90%`, upstream licence since v8): fine as an unmodified separate monitoring tool, flagged for the record.

## Runtime dependencies (compile + runtime scope)

Module: LRS = LabResultService, CP = CommonProto.

| # | group:artifact:version | Module(s) | Scope | Licence (SPDX) | Apache-2.0 compatible | In boot jar | Licence declared in |
|---|---|---|---|---|---|---|---|
| 1 | `ch.qos.logback:logback-classic:1.5.38` | LRS | compile | EPL-2.0 OR LGPL-2.1-only | yes, electing EPL-2.0 (ASF Category B) | yes | parent `ch.qos.logback:logback-parent:1.5.38` |
| 2 | `ch.qos.logback:logback-core:1.5.38` | LRS | compile | EPL-2.0 OR LGPL-2.1-only | yes, electing EPL-2.0 (ASF Category B) | yes | parent `ch.qos.logback:logback-parent:1.5.38` |
| 3 | `com.benchmark:common-proto:0.0.1-SNAPSHOT` | LRS | compile | Apache-2.0 (own code, repo `LICENSE`) | yes | yes | own POM |
| 4 | `com.fasterxml.jackson.core:jackson-annotations:2.21` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 5 | `com.google.android:annotations:4.1.1.4` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 6 | `com.google.api.grpc:proto-google-common-protos:2.64.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 7 | `com.google.code.findbugs:jsr305:3.0.2` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 8 | `com.google.code.gson:gson:2.13.2` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 9 | `com.google.errorprone:error_prone_annotations:2.50.0` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 10 | `com.google.guava:failureaccess:1.0.3` | LRS, CP | compile | Apache-2.0 | yes | yes | parent `com.google.guava:guava-parent:33.4.0-android` |
| 11 | `com.google.guava:guava:33.6.0-android` | LRS, CP | compile | Apache-2.0 | yes | yes | parent `com.google.guava:guava-parent:33.6.0-android` |
| 12 | `com.google.guava:listenablefuture:9999.0-empty-to-avoid-conflict-with-guava` | LRS, CP | compile | Apache-2.0 | yes | yes | parent `com.google.guava:guava-parent:26.0-android` |
| 13 | `com.google.j2objc:j2objc-annotations:3.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 14 | `com.google.protobuf:protobuf-java-util:4.35.1` | LRS | runtime | BSD-3-Clause | yes | yes | parent `com.google.protobuf:protobuf-parent:4.35.1` |
| 15 | `com.google.protobuf:protobuf-java:4.35.1` | LRS, CP | compile | BSD-3-Clause | yes | yes | parent `com.google.protobuf:protobuf-parent:4.35.1` |
| 16 | `com.graphql-java:graphql-java:25.0` | LRS | compile | MIT | yes | yes | own POM |
| 17 | `com.graphql-java:java-dataloader:6.0.0` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 18 | `com.sun.istack:istack-commons-runtime:4.1.2` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `com.sun.istack:istack-commons:4.1.2` |
| 19 | `com.zaxxer:HikariCP:7.0.2` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 20 | `commons-logging:commons-logging:1.3.6` | LRS | compile | Apache-2.0 | yes | yes | parent `org.apache:apache:37` |
| 21 | `io.grpc:grpc-api:1.83.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 22 | `io.grpc:grpc-context:1.83.1` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 23 | `io.grpc:grpc-core:1.83.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 24 | `io.grpc:grpc-netty:1.83.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 25 | `io.grpc:grpc-protobuf-lite:1.83.1` | LRS, CP | runtime | Apache-2.0 | yes | yes | own POM |
| 26 | `io.grpc:grpc-protobuf:1.83.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 27 | `io.grpc:grpc-services:1.83.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 28 | `io.grpc:grpc-stub:1.83.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 29 | `io.grpc:grpc-util:1.83.1` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 30 | `io.micrometer:context-propagation:1.2.1` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 31 | `io.micrometer:micrometer-commons:1.17.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 32 | `io.micrometer:micrometer-core:1.17.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 33 | `io.micrometer:micrometer-jakarta9:1.17.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 34 | `io.micrometer:micrometer-observation:1.17.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 35 | `io.micrometer:micrometer-registry-prometheus:1.17.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 36 | `io.netty:netty-buffer:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 37 | `io.netty:netty-codec-base:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 38 | `io.netty:netty-codec-compression:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 39 | `io.netty:netty-codec-http2:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 40 | `io.netty:netty-codec-http:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 41 | `io.netty:netty-codec-socks:4.2.17.Final` | LRS | runtime | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 42 | `io.netty:netty-common:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 43 | `io.netty:netty-handler-proxy:4.2.17.Final` | LRS | runtime | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 44 | `io.netty:netty-handler:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 45 | `io.netty:netty-resolver:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 46 | `io.netty:netty-transport-native-unix-common:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 47 | `io.netty:netty-transport:4.2.17.Final` | LRS | compile | Apache-2.0 | yes | yes | parent `io.netty:netty-parent:4.2.17.Final` |
| 48 | `io.perfmark:perfmark-api:0.27.0` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 49 | `io.projectreactor:reactor-core:3.8.7` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 50 | `io.prometheus:prometheus-metrics-config:1.7.0` | LRS | compile | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 51 | `io.prometheus:prometheus-metrics-core:1.7.0` | LRS | compile | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 52 | `io.prometheus:prometheus-metrics-exposition-formats:1.7.0` | LRS | runtime | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 53 | `io.prometheus:prometheus-metrics-exposition-textformats:1.7.0` | LRS | runtime | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 54 | `io.prometheus:prometheus-metrics-model:1.7.0` | LRS | compile | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 55 | `io.prometheus:prometheus-metrics-tracer-common:1.7.0` | LRS | compile | Apache-2.0 | yes | yes | parent `io.prometheus:client_java_parent:1.7.0` |
| 56 | `jakarta.activation:jakarta.activation-api:2.1.4` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | own POM |
| 57 | `jakarta.annotation:jakarta.annotation-api:3.0.0` | LRS | compile | EPL-2.0 OR GPL-2.0-with-classpath-exception | yes, electing EPL-2.0 (ASF Category B) | yes | own POM |
| 58 | `jakarta.inject:jakarta.inject-api:2.0.1` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 59 | `jakarta.persistence:jakarta.persistence-api:3.2.0` | LRS | compile | EPL-2.0 OR EDL-1.0 (BSD-3-Clause) | yes, electing EDL-1.0 (BSD-3-Clause) | yes | own POM |
| 60 | `jakarta.transaction:jakarta.transaction-api:2.0.1` | LRS | compile | EPL-2.0 OR GPL-2.0-with-classpath-exception | yes, electing EPL-2.0 (ASF Category B) | yes | own POM |
| 61 | `jakarta.xml.bind:jakarta.xml.bind-api:4.0.5` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `jakarta.xml.bind:jakarta.xml.bind-api-parent:4.0.5` |
| 62 | `net.bytebuddy:byte-buddy:1.18.11` | LRS | runtime | Apache-2.0 | yes | yes | parent `net.bytebuddy:byte-buddy-parent:1.18.11` |
| 63 | `org.antlr:antlr4-runtime:4.13.2` | LRS | compile | BSD-3-Clause | yes | yes | parent `org.antlr:antlr4-master:4.13.2` |
| 64 | `org.apache.logging.log4j:log4j-api:2.25.5` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 65 | `org.apache.logging.log4j:log4j-to-slf4j:2.25.5` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 66 | `org.apache.tomcat.embed:tomcat-embed-core:11.0.24` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 67 | `org.apache.tomcat.embed:tomcat-embed-el:11.0.24` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 68 | `org.apache.tomcat.embed:tomcat-embed-websocket:11.0.24` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 69 | `org.aspectj:aspectjweaver:1.9.25.1` | LRS | compile | EPL-2.0 | yes (EPL-2.0: weak copyleft, binary redistribution unmodified; ASF Category B) | yes | own POM |
| 70 | `org.checkerframework:checker-qual:3.55.1` | LRS | runtime | MIT | yes | yes | own POM |
| 71 | `org.codehaus.mojo:animal-sniffer-annotations:1.27` | LRS, CP | compile | MIT | yes | yes | parent `org.codehaus.mojo:animal-sniffer-parent:1.27` |
| 72 | `org.eclipse.angus:angus-activation:2.0.3` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `org.eclipse.angus:angus-activation-project:2.0.3` |
| 73 | `org.flywaydb:flyway-core:12.4.0` | LRS | compile | Apache-2.0 | yes | yes | parent `org.flywaydb:flyway-parent:12.4.0` |
| 74 | `org.flywaydb:flyway-database-postgresql:12.4.0` | LRS | compile | Apache-2.0 | yes | yes | parent `org.flywaydb:flyway-parent:12.4.0` |
| 75 | `org.glassfish.jaxb:jaxb-core:4.0.9` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `org.glassfish.jaxb:jaxb-parent:4.0.9` |
| 76 | `org.glassfish.jaxb:jaxb-runtime:4.0.9` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `org.glassfish.jaxb:jaxb-parent:4.0.9` |
| 77 | `org.glassfish.jaxb:txw2:4.0.9` | LRS | runtime | EDL-1.0 (BSD-3-Clause) | yes | yes | parent `org.glassfish.jaxb:jaxb-parent:4.0.9` |
| 78 | `org.hdrhistogram:HdrHistogram:2.2.2` | LRS | runtime | CC0-1.0 OR BSD-2-Clause | yes | yes | own POM |
| 79 | `org.hibernate.models:hibernate-models:1.1.1` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 80 | `org.hibernate.orm:hibernate-core:7.4.5.Final` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 81 | `org.jboss.logging:jboss-logging:3.6.3.Final` | LRS | runtime | Apache-2.0 | yes | yes | own POM |
| 82 | `org.jspecify:jspecify:1.0.1` | LRS, CP | compile | Apache-2.0 | yes | yes | own POM |
| 83 | `org.postgresql:postgresql:42.7.13` | LRS | runtime | BSD-2-Clause | yes | yes | own POM |
| 84 | `org.projectlombok:lombok:1.18.46` | LRS | compile (optional) | MIT | yes | no (optional, excluded by repackage) | own POM |
| 85 | `org.reactivestreams:reactive-streams:1.0.4` | LRS | compile | MIT-0 | yes | yes | own POM |
| 86 | `org.slf4j:jul-to-slf4j:2.0.18` | LRS | compile | MIT | yes | yes | parent `org.slf4j:slf4j-bom:2.0.18` |
| 87 | `org.slf4j:slf4j-api:2.0.18` | LRS | compile | MIT | yes | yes | parent `org.slf4j:slf4j-bom:2.0.18` |
| 88 | `org.springframework.boot:spring-boot-actuator-autoconfigure:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 89 | `org.springframework.boot:spring-boot-actuator:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 90 | `org.springframework.boot:spring-boot-autoconfigure:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 91 | `org.springframework.boot:spring-boot-data-commons:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 92 | `org.springframework.boot:spring-boot-data-jpa:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 93 | `org.springframework.boot:spring-boot-flyway:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 94 | `org.springframework.boot:spring-boot-graphql:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 95 | `org.springframework.boot:spring-boot-grpc-server:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 96 | `org.springframework.boot:spring-boot-health:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 97 | `org.springframework.boot:spring-boot-hibernate:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 98 | `org.springframework.boot:spring-boot-http-converter:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 99 | `org.springframework.boot:spring-boot-jackson:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 100 | `org.springframework.boot:spring-boot-jdbc:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 101 | `org.springframework.boot:spring-boot-jpa:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 102 | `org.springframework.boot:spring-boot-micrometer-metrics:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 103 | `org.springframework.boot:spring-boot-micrometer-observation:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 104 | `org.springframework.boot:spring-boot-persistence:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 105 | `org.springframework.boot:spring-boot-reactor:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 106 | `org.springframework.boot:spring-boot-servlet:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 107 | `org.springframework.boot:spring-boot-sql:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 108 | `org.springframework.boot:spring-boot-starter-actuator:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 109 | `org.springframework.boot:spring-boot-starter-data-jpa:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 110 | `org.springframework.boot:spring-boot-starter-flyway:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 111 | `org.springframework.boot:spring-boot-starter-graphql:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 112 | `org.springframework.boot:spring-boot-starter-grpc-server:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 113 | `org.springframework.boot:spring-boot-starter-jackson:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 114 | `org.springframework.boot:spring-boot-starter-jdbc:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 115 | `org.springframework.boot:spring-boot-starter-logging:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 116 | `org.springframework.boot:spring-boot-starter-micrometer-metrics:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 117 | `org.springframework.boot:spring-boot-starter-tomcat-runtime:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 118 | `org.springframework.boot:spring-boot-starter-tomcat:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 119 | `org.springframework.boot:spring-boot-starter-webmvc:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 120 | `org.springframework.boot:spring-boot-starter:4.1.1` | LRS | compile | Apache-2.0 | yes | no (starter POM jar, excluded by repackage) | own POM |
| 121 | `org.springframework.boot:spring-boot-tomcat:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 122 | `org.springframework.boot:spring-boot-transaction:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 123 | `org.springframework.boot:spring-boot-web-server:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 124 | `org.springframework.boot:spring-boot-webmvc:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 125 | `org.springframework.boot:spring-boot:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 126 | `org.springframework.data:spring-data-commons:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | parent `org.springframework.data.build:spring-data-parent:4.1.1` |
| 127 | `org.springframework.data:spring-data-jpa:4.1.1` | LRS | compile | Apache-2.0 | yes | yes | parent `org.springframework.data.build:spring-data-parent:4.1.1` |
| 128 | `org.springframework.graphql:spring-graphql:2.0.5` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 129 | `org.springframework.grpc:spring-grpc-core:1.1.1` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 130 | `org.springframework:spring-aop:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 131 | `org.springframework:spring-aspects:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 132 | `org.springframework:spring-beans:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 133 | `org.springframework:spring-context:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 134 | `org.springframework:spring-core:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 135 | `org.springframework:spring-expression:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 136 | `org.springframework:spring-jdbc:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 137 | `org.springframework:spring-orm:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 138 | `org.springframework:spring-tx:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 139 | `org.springframework:spring-web:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 140 | `org.springframework:spring-webmvc:7.0.9` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 141 | `org.yaml:snakeyaml:2.6` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 142 | `tools.jackson.core:jackson-core:3.1.5` | LRS | compile | Apache-2.0 | yes | yes | own POM |
| 143 | `tools.jackson.core:jackson-databind:3.1.5` | LRS | compile | Apache-2.0 | yes | yes | own POM |

## Test-only dependencies (LabResultService, scope `test`)

Not shipped. 67 artefacts: Apache-2.0 49, MIT 8, EPL-2.0 6 (JUnit 6), BSD-3-Clause 2, Apache-2.0 OR BSD 1, `jna` LGPL-2.1-or-later OR Apache-2.0 (used under Apache-2.0).

| group:artifact:version | Licence (SPDX) |
|---|---|
| `com.github.docker-java:docker-java-api:3.7.1` | Apache-2.0 |
| `com.github.docker-java:docker-java-transport-zerodep:3.7.1` | Apache-2.0 |
| `com.github.docker-java:docker-java-transport:3.7.1` | Apache-2.0 |
| `com.jayway.jsonpath:json-path:2.10.0` | Apache-2.0 |
| `com.tngtech.archunit:archunit-junit5-api:1.5.1` | Apache-2.0 |
| `com.tngtech.archunit:archunit-junit5-engine-api:1.5.1` | Apache-2.0 |
| `com.tngtech.archunit:archunit-junit5-engine:1.5.1` | Apache-2.0 |
| `com.tngtech.archunit:archunit-junit5:1.5.1` | Apache-2.0 |
| `com.tngtech.archunit:archunit:1.5.1` | Apache-2.0 OR BSD |
| `com.vaadin.external.google:android-json:0.0.20131108.vaadin1` | Apache-2.0 |
| `commons-codec:commons-codec:1.21.0` | Apache-2.0 |
| `commons-io:commons-io:2.20.0` | Apache-2.0 |
| `io.micrometer:micrometer-observation-test:1.17.1` | Apache-2.0 |
| `net.bytebuddy:byte-buddy-agent:1.18.11` | Apache-2.0 |
| `net.java.dev.jna:jna:5.18.1` | LGPL-2.1-or-later OR Apache-2.0 |
| `net.minidev:accessors-smart:2.6.0` | Apache-2.0 |
| `net.minidev:json-smart:2.6.0` | Apache-2.0 |
| `org.apache.commons:commons-compress:1.28.0` | Apache-2.0 |
| `org.apache.commons:commons-lang3:3.20.0` | Apache-2.0 |
| `org.apiguardian:apiguardian-api:1.1.2` | Apache-2.0 |
| `org.assertj:assertj-core:3.27.7` | Apache-2.0 |
| `org.awaitility:awaitility:4.3.0` | Apache-2.0 |
| `org.hamcrest:hamcrest:3.0` | BSD-3-Clause |
| `org.jetbrains:annotations:17.0.0` | Apache-2.0 |
| `org.junit.jupiter:junit-jupiter-api:6.0.3` | EPL-2.0 |
| `org.junit.jupiter:junit-jupiter-engine:6.0.3` | EPL-2.0 |
| `org.junit.jupiter:junit-jupiter-params:6.0.3` | EPL-2.0 |
| `org.junit.jupiter:junit-jupiter:6.0.3` | EPL-2.0 |
| `org.junit.platform:junit-platform-commons:6.0.3` | EPL-2.0 |
| `org.junit.platform:junit-platform-engine:6.0.3` | EPL-2.0 |
| `org.mockito:mockito-core:5.23.0` | MIT |
| `org.mockito:mockito-junit-jupiter:5.23.0` | MIT |
| `org.objenesis:objenesis:3.3` | Apache-2.0 |
| `org.opentest4j:opentest4j:1.3.0` | Apache-2.0 |
| `org.ow2.asm:asm:9.7.1` | BSD-3-Clause |
| `org.rnorth.duct-tape:duct-tape:1.0.8` | MIT |
| `org.skyscreamer:jsonassert:1.5.3` | Apache-2.0 |
| `org.springframework.boot:spring-boot-data-jpa-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-graphql-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-http-codec:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-jdbc-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-jpa-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-micrometer-metrics-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-resttestclient:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-actuator-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-data-jpa-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-flyway-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-graphql-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-jackson-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-jdbc-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-micrometer-metrics-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-starter-webmvc-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-test-autoconfigure:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-testcontainers:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-webmvc-test:4.1.1` | Apache-2.0 |
| `org.springframework.boot:spring-boot-webtestclient:4.1.1` | Apache-2.0 |
| `org.springframework.graphql:spring-graphql-test:2.0.5` | Apache-2.0 |
| `org.springframework:spring-test:7.0.9` | Apache-2.0 |
| `org.springframework:spring-webflux:7.0.9` | Apache-2.0 |
| `org.testcontainers:testcontainers-database-commons:2.0.5` | MIT |
| `org.testcontainers:testcontainers-jdbc:2.0.5` | MIT |
| `org.testcontainers:testcontainers-junit-jupiter:2.0.5` | MIT |
| `org.testcontainers:testcontainers-postgresql:2.0.5` | MIT |
| `org.testcontainers:testcontainers:2.0.5` | MIT |
| `org.xmlunit:xmlunit-core:2.11.0` | Apache-2.0 |
