package com.RA.RovArk.dto;

import java.math.BigDecimal;
import java.util.List;

public record FilterOptionsDto(
        long totalCars,
        List<FacetItem> brands,
        List<FacetItem> bodyTypes,
        List<FacetItem> fuelTypes,
        List<FacetItem> transmissions,
        List<FacetItem> drivetrains,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        Integer minYear,
        Integer maxYear
) {
    public record FacetItem(String value, long count) {}
}
