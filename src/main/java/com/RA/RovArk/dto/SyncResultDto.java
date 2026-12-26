package com.RA.RovArk.dto;

import java.time.Instant;
import java.util.List;

public record SyncResultDto(
        String provider,
        String query,
        int fetchedCount,
        int savedCount,
        long totalCatalogCount,
        String status,
        String message,
        Instant ranAt
) {
    public record MarketStatusDto(
            long totalCars,
            long totalBrands,
            long totalOffers,
            List<SyncLogItem> recentSyncs
    ) {}

    public record SyncLogItem(
            Long id,
            String provider,
            String queryLabel,
            int fetchedCount,
            int savedCount,
            String status,
            String message,
            Instant ranAt
    ) {}
}
