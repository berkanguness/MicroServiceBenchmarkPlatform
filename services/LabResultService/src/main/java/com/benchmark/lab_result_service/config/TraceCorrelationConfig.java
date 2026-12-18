package com.benchmark.lab_result_service.config;

import java.io.IOException;
import java.util.regex.Pattern;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import io.grpc.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.grpc.server.GlobalServerInterceptor;
import org.springframework.web.filter.OncePerRequestFilter;

/** Opt-in diagnostic evidence only. Do not enable in normal performance campaigns. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.trace.enabled", havingValue = "true")
public class TraceCorrelationConfig {
    private static final Logger LOG = LoggerFactory.getLogger(TraceCorrelationConfig.class);
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9._-]{1,64}");
    private static final Metadata.Key<String> GRPC_ID =
        Metadata.Key.of("x-request-id", Metadata.ASCII_STRING_MARSHALLER);

    static boolean valid(String id) { return id != null && ID.matcher(id).matches(); }

    @Bean
    FilterRegistrationBean<OncePerRequestFilter> labTraceFilter() {
        var bean = new FilterRegistrationBean<OncePerRequestFilter>();
        bean.setFilter(new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                    FilterChain chain) throws ServletException, IOException {
                String id = req.getHeader("X-Request-Id");
                boolean graphql = "/graphql".equals(req.getServletPath());
                String protocol = graphql ? "graphql" : "rest";
                if (valid(id)) LOG.info("qa_trace_received protocol={} requestId={}", protocol, id);
                chain.doFilter(req, res);
            }
        });
        bean.addUrlPatterns("/api/v1/*", "/graphql");
        bean.setName("labTraceCorrelation");
        return bean;
    }

    @Bean
    @GlobalServerInterceptor
    ServerInterceptor labTraceInterceptor() {
        return new ServerInterceptor() {
            @Override
            public <Q, R> ServerCall.Listener<Q> interceptCall(ServerCall<Q,R> call,
                    Metadata headers, ServerCallHandler<Q,R> next) {
                String id = headers.get(GRPC_ID);
                if (valid(id)) LOG.info("qa_trace_received protocol=grpc requestId={}", id);
                return next.startCall(call, headers);
            }
        };
    }
}
