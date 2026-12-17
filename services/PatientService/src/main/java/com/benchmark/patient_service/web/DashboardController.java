package com.benchmark.patient_service.web;

import com.benchmark.patient_service.client.RequestIds;
import com.benchmark.patient_service.client.Scenario;
import com.benchmark.patient_service.dto.DashboardResponse;
import com.benchmark.patient_service.service.LabRouter;
import java.util.Locale;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/bff")
public class DashboardController
{
    private final LabRouter router;

    public DashboardController(LabRouter router) {
        this.router = router;
    }

    // Örnek: GET /api/bff/patients/3/lab?protocol=grpc&scenario=S1
    // S11: cevapta X-Request-Id (iz kimliği) ve Server-Timing hop süresi (BFF -> LabResultService, ms) döner.
    @GetMapping("/patients/{patientId}/lab")
    public ResponseEntity<DashboardResponse> lab(@PathVariable long patientId,
                                                 @RequestParam String protocol,
                                                 @RequestParam(defaultValue = "S2") Scenario scenario,
                                                 @RequestHeader(value = RequestIds.HEADER, required = false) String requestId) {
        String id = RequestIds.resolve(requestId);
        DashboardResponse body = router.fetch(protocol, scenario, patientId, id);
        return ResponseEntity.ok()
                .header(RequestIds.HEADER, id)
                .header("Server-Timing", String.format(Locale.ROOT, "hop;dur=%.3f;desc=\"%s\"",
                        body.hopLatencyMs(), body.protocol()))
                .body(body);
    }
}