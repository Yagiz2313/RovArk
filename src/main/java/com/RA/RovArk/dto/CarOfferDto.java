package com.RA.RovArk.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record CarOfferDto(
        Long id,
        String sourceName,
        String offerType,
        BigDecimal price,
        String sourceUrl,
        Instant checkedAt
) {}
