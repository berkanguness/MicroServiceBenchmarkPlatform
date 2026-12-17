package com.benchmark.patient_service.client;

import java.util.UUID;
import java.util.regex.Pattern;

public final class RequestIds
{
    public static final String HEADER = "X-Request-Id";
    public static final String GRPC_KEY = "x-request-id";

    private static final Pattern VALID = Pattern.compile("[A-Za-z0-9._-]{1,64}");

    private RequestIds() {}

    public static String resolve(String incoming){
        if (incoming != null && VALID.matcher(incoming).matches()){
            return incoming;
        }

        return UUID.randomUUID().toString();
    }
}
