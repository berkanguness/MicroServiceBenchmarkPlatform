package com.benchmark.patient_service.client;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class RequestIdsTest {

    @Test
    void plainClientIdIsKept() {
        assertThat(RequestIds.resolve("k6-run7-vu12-it0345")).isEqualTo("k6-run7-vu12-it0345");
    }

    @Test
    void missingIdBecomesUuid() {
        assertThat(UUID.fromString(RequestIds.resolve(null))).isNotNull();
    }

    @Test
    void unsafeOrTooLongIdIsReplaced() {
        assertThat(RequestIds.resolve("abc\r\nX-Evil: 1")).doesNotContain("\n").doesNotContain("Evil");
        assertThat(RequestIds.resolve("a".repeat(65))).hasSize(36);
        assertThat(RequestIds.resolve("")).hasSize(36);
    }
}