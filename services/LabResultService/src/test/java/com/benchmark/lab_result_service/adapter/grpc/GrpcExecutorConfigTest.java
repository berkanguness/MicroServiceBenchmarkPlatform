package com.benchmark.lab_result_service.adapter.grpc;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class GrpcExecutorConfigTest {

    @Test
    void configCreatesAProviderWith200Threads() {
        FixedGrpcExecutorProvider provider = new GrpcExecutorConfig().fixedGrpcExecutorProvider();
        try {
            assertThat(provider.threads()).isEqualTo(200);
            ThreadPoolExecutor pool = (ThreadPoolExecutor) provider.getExecutor();
            assertThat(pool.getCorePoolSize()).isEqualTo(200);
            assertThat(pool.getMaximumPoolSize()).isEqualTo(200);
        } finally {
            provider.destroy();
        }
    }

    @Test
    void workersAreNamedAndDaemon() throws Exception {
        FixedGrpcExecutorProvider provider = new FixedGrpcExecutorProvider(2);
        try {
            ThreadPoolExecutor pool = (ThreadPoolExecutor) provider.getExecutor();
            String name = pool.submit(() -> Thread.currentThread().getName()).get(5, TimeUnit.SECONDS);
            boolean daemon = pool.submit(() -> Thread.currentThread().isDaemon()).get(5, TimeUnit.SECONDS);
            assertThat(name).startsWith("grpc-worker-");
            assertThat(daemon).isTrue();
        } finally {
            provider.destroy();
        }
    }

    @Test
    void destroyShutsThePoolDown() {
        FixedGrpcExecutorProvider provider = new FixedGrpcExecutorProvider(2);
        provider.destroy();
        assertThat(((ThreadPoolExecutor) provider.getExecutor()).isShutdown()).isTrue();
    }
}