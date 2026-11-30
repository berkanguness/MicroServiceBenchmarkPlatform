package com.benchmark.lab_result_service.adapter.grpc;

import java.util.concurrent.Executor;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.boot.grpc.server.autoconfigure.GrpcServerExecutorProvider;


public final class FixedGrpcExecutorProvider implements GrpcServerExecutorProvider, DisposableBean {

    private final int threads;
    private final ThreadPoolExecutor pool;

    FixedGrpcExecutorProvider(int threads) {
        this.threads = threads;
        AtomicInteger n = new AtomicInteger();
        this.pool = new ThreadPoolExecutor(threads, threads, 0L, TimeUnit.MILLISECONDS,
                new LinkedBlockingQueue<>(), r -> {
            Thread t = new Thread(r, "grpc-worker-" + n.incrementAndGet());
            t.setDaemon(true);
            return t;
        });
    }

    @Override
    public Executor getExecutor() {
        return pool;
    }

    public int threads() {
        return threads;
    }

    @Override
    public void destroy() {
        pool.shutdown();
    }
}