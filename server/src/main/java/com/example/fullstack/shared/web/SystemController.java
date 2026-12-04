package com.example.fullstack.shared.web;

import com.example.fullstack.shared.infrastructure.SystemMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/system")
public class SystemController {

    private final SystemMapper systemMapper;
    private final String applicationVersion;

    public SystemController(
            SystemMapper systemMapper,
            @Value("${info.app.version:dev}") String applicationVersion
    ) {
        this.systemMapper = systemMapper;
        this.applicationVersion = applicationVersion;
    }

    @GetMapping("/status")
    public StatusResponse status() {
        boolean databaseReady = systemMapper.ping() == 1;
        return new StatusResponse("UP", databaseReady, applicationVersion, Instant.now());
    }

    public record StatusResponse(String status, boolean databaseReady, String version, Instant timestamp) {
    }
}
