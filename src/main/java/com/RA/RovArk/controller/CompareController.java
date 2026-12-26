package com.RA.RovArk.controller;

import com.RA.RovArk.dto.CompareResponse;
import com.RA.RovArk.service.CompareService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/compare")
public class CompareController {

    private final CompareService compareService;

    public CompareController(CompareService compareService) {
        this.compareService = compareService;
    }

    @GetMapping
    public CompareResponse compare(@RequestParam List<Long> ids) {
        return compareService.compare(ids);
    }
}
