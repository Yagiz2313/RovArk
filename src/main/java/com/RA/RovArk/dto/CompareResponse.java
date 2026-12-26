package com.RA.RovArk.dto;

import java.util.List;
import java.util.Map;

public record CompareResponse(
        List<CarDetailDto> cars,
        Map<String, Long> bestByMetric
) {}
