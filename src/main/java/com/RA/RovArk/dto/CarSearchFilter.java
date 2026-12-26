package com.RA.RovArk.dto;

import java.math.BigDecimal;
import java.util.List;

public record CarSearchFilter(
        String q,
        List<String> brands,
        List<String> bodyTypes,
        List<String> fuelTypes,
        List<String> transmissions,
        List<String> drivetrains,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        Integer minHp,
        Integer minYear,
        Integer maxYear,
        Integer page,
        Integer size,
        String sort
) {
    public int safePage() {
        return page == null || page < 0 ? 0 : page;
    }

    public int safeSize() {
        if (size == null || size < 1) return 24;
        return Math.min(size, 300);
    }
}
