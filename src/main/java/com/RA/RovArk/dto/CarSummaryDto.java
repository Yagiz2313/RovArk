package com.RA.RovArk.dto;

import java.math.BigDecimal;

public record CarSummaryDto(
        Long id,
        String slug,
        String brand,
        String model,
        String trimName,
        Integer modelYear,
        String bodyType,
        String segment,
        String fuelType,
        String transmission,
        String drivetrain,
        Integer horsepower,
        BigDecimal zeroToHundred,
        BigDecimal fuelConsumption,
        BigDecimal electricConsumption,
        Integer wltpRangeKm,
        Integer luggageLiters,
        Integer ncapStars,
        BigDecimal minPrice,
        BigDecimal avgPrice,
        int offerCount,
        String imageUrl,
        String dataSource
) {}
