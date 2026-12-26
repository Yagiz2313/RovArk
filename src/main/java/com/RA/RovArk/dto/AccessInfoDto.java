package com.RA.RovArk.dto;

import java.util.List;

public record AccessInfoDto(
        int port,
        String localUrl,
        List<String> networkUrls,
        String recommendedPhoneUrl
) {}
