package com.RA.RovArk.controller;

import com.RA.RovArk.dto.SyncResultDto;
import com.RA.RovArk.service.MarketSyncService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/market")
public class MarketController {

    private final MarketSyncService marketSyncService;

    public MarketController(MarketSyncService marketSyncService) {
        this.marketSyncService = marketSyncService;
    }

    @GetMapping("/status")
    public SyncResultDto.MarketStatusDto status() {
        return marketSyncService.getStatus();
    }

    @PostMapping("/sync")
    public SyncResultDto sync(
            @RequestParam(required = false, defaultValue = "") String make,
            @RequestParam(defaultValue = "20") int limit) {
        return marketSyncService.syncFromOpenDataSoft(make, limit);
    }

    @GetMapping("/nhtsa-models")
    public List<String> nhtsaModels(@RequestParam String make) {
        return marketSyncService.fetchNhtsaModels(make);
    }
}
