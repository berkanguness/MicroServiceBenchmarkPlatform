package com.benchmark.lab_result_service.adapter.grpc;

import com.benchmark.lab_result_service.testsupport.GeneratedViews;
import com.google.protobuf.MessageLite;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;
import static org.junit.jupiter.api.Assertions.*;

/** Explicit opt-in encoding microbenchmark; no HTTP/DB time or server measurement is claimed. */
class SerializationProbeTest {
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private static volatile long consumed;

    private static JsonNode graphqlTree(Object dto,String root) {
        JsonNode value=JSON.valueToTree(dto);stringIds(value);
        ObjectNode envelope=JSON.createObjectNode();
        ObjectNode data=JSON.createObjectNode();data.set(root,value);envelope.set("data",data);return envelope;
    }
    private static void stringIds(JsonNode node) {
        if(node instanceof ObjectNode obj){
            if(obj.has("id"))obj.put("id",obj.path("id").asString());
            for(JsonNode child:obj)stringIds(child);
        }else if(node.isArray())for(JsonNode child:node)stringIds(child);
    }
    private static Map<String,Object> measure(String scenario,String protocol,Object payload,Supplier<byte[]> encoder) {
        final int warmup=200,batches=10,iterations=100;
        byte[] expected=encoder.get();assertTrue(expected.length>0);
        for(int i=0;i<warmup;i++)consumed+=encoder.get().length;
        List<Double> means=new ArrayList<>();
        for(int batch=0;batch<batches;batch++){
            long start=System.nanoTime(),bytes=0;
            for(int i=0;i<iterations;i++)bytes+=encoder.get().length;
            long elapsed=System.nanoTime()-start;consumed+=bytes;
            assertEquals((long)expected.length*iterations,bytes);
            means.add((double)elapsed/iterations);
        }
        // Verify encoding and decoding outside the timed section.
        if(payload instanceof MessageLite message){
            try{assertEquals(message,message.getParserForType().parseFrom(expected));}catch(Exception e){throw new AssertionError(e);}
        }else assertEquals(JSON.readTree(JSON.writeValueAsBytes(payload)),JSON.readTree(expected));
        Map<String,Object> row=new LinkedHashMap<>();
        row.put("scenario",scenario);row.put("protocol",protocol);row.put("encodedBytes",expected.length);
        row.put("warmupIterations",warmup);row.put("batches",batches);row.put("iterationsPerBatch",iterations);
        row.put("batchMeanNsPerEncoding",means);
        List<Double> sorted=new ArrayList<>(means);Collections.sort(sorted);
        row.put("medianBatchMeanNsPerEncoding",(sorted.get(4)+sorted.get(5))/2);
        row.put("minBatchMeanNsPerEncoding",sorted.getFirst());row.put("maxBatchMeanNsPerEncoding",sorted.getLast());
        return row;
    }
    @Test void optionalSerializationExperiment() throws Exception {
        org.junit.jupiter.api.Assumptions.assumeTrue(Boolean.getBoolean("qa.serialization"), "Explicit -Dqa.serialization=true required");
        var summary=GeneratedViews.summary(3);var history=GeneratedViews.history(1);
        assertEquals(100,history.reports().size());assertEquals(1000,history.reports().stream().mapToInt(r->r.items().size()).sum());
        List<Map<String,Object>> rows=new ArrayList<>();
        for(String scenario:List.of("S1","S2")){
            Object dto=scenario.equals("S1")?summary:history;
            JsonNode graphql=graphqlTree(dto,scenario.equals("S1")?"patientSummary":"patientLabHistory");
            MessageLite proto=scenario.equals("S1")?GrpcMapper.summary(summary):GrpcMapper.history(history);
            rows.add(measure(scenario,"REST",dto,()->JSON.writeValueAsBytes(dto)));
            rows.add(measure(scenario,"GRAPHQL",graphql,()->JSON.writeValueAsBytes(graphql)));
            rows.add(measure(scenario,"GRPC",proto,proto::toByteArray));
        }
        var projected=history.reports().stream().map(r->Map.of("items",r.items().stream().map(i->Map.of("testName",i.testName(),"resultValue",i.resultValue())).toList())).toList();
        var s2b=Map.of("data",Map.of("patientLabHistory",Map.of("reports",projected)));
        rows.add(measure("S2b","GRAPHQL",s2b,()->JSON.writeValueAsBytes(s2b)));
        var output=new LinkedHashMap<String,Object>();
        output.put("kind","serialization-encoding-microbenchmark");output.put("officialLoadBenchmark",false);
        output.put("gitSha",System.getProperty("git.sha","unknown"));output.put("seed",4912026);
        output.put("dataset","GeneratedViews from unchanged SyntheticDatasetGenerator; S1 patient 3, S2 patient 1");
        output.put("boundary","Prepared DTO/tree/message to encoded byte array; includes allocation; excludes DB, network, GraphQL execution/selection, DTO mapping and decoding. Batch means are NOT request latency percentiles.");
        output.put("comparability","S2b is narrower and reported separately; envelope/ID representation differences retained; source SHA does not imply identical encoding bytes across protocols.");
        output.put("rows",rows);output.put("consumedBytes",consumed);
        Files.createDirectories(Path.of("target"));Files.write(Path.of("target/serialization-probe.json"),JSON.writerWithDefaultPrettyPrinter().writeValueAsBytes(output));
    }
}
