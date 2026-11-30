package com.benchmark.lab_result_service.adapter.grpc;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** gRPC işleyicileri Tomcat ile aynı sınırda çalışır: sabit 200 thread (RFC 0001 §3.1). */
@Configuration(proxyBeanMethods = false)
public class GrpcExecutorConfig {

    static final int THREADS = 200;

    @Bean
    FixedGrpcExecutorProvider fixedGrpcExecutorProvider() {
        return new FixedGrpcExecutorProvider(THREADS);
    }
}