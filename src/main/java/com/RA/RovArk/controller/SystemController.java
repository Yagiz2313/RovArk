package com.RA.RovArk.controller;

import com.RA.RovArk.dto.AccessInfoDto;
import com.RA.RovArk.service.NetworkAccessService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/system")
public class SystemController {

    private final NetworkAccessService networkAccessService;

    public SystemController(NetworkAccessService networkAccessService) {
        this.networkAccessService = networkAccessService;
    }

    @GetMapping("/access-info")
    public AccessInfoDto accessInfo() {
        return networkAccessService.getAccessInfo();
    }
}
