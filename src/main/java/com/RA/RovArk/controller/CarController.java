package com.RA.RovArk.controller;

import com.RA.RovArk.dto.CarDetailDto;
import com.RA.RovArk.dto.CarSearchFilter;
import com.RA.RovArk.dto.CarSummaryDto;
import com.RA.RovArk.dto.FilterOptionsDto;
import com.RA.RovArk.service.CarService;
import com.RA.RovArk.service.SearchService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.io.PrintWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/cars")
public class CarController {

    private final CarService carService;
    private final SearchService searchService;

    public CarController(CarService carService, SearchService searchService) {
        this.carService = carService;
        this.searchService = searchService;
    }

    @GetMapping
    public Page<CarSummaryDto> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) List<String> brand,
            @RequestParam(required = false) List<String> bodyType,
            @RequestParam(required = false) List<String> fuelType,
            @RequestParam(required = false) List<String> transmission,
            @RequestParam(required = false) List<String> drivetrain,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer minHp,
            @RequestParam(required = false) Integer minYear,
            @RequestParam(required = false) Integer maxYear,
            @RequestParam(defaultValue = "0") Integer page,
            @RequestParam(defaultValue = "24") Integer size,
            @RequestParam(defaultValue = "price_asc") String sort) {
        CarSearchFilter filter = new CarSearchFilter(
                q, brand, bodyType, fuelType, transmission, drivetrain,
                minPrice, maxPrice, minHp, minYear, maxYear, page, size, sort
        );
        return searchService.search(filter);
    }

    @GetMapping("/{id}")
    public CarDetailDto getById(@PathVariable Long id) {
        return carService.getById(id);
    }

    @GetMapping("/slug/{slug}")
    public CarDetailDto getBySlug(@PathVariable String slug) {
        return carService.getBySlug(slug);
    }

    @GetMapping("/filters")
    public FilterOptionsDto getFilters() {
        return carService.getFilterOptions();
    }

    @GetMapping("/suggest")
    public List<CarSummaryDto> suggest(@RequestParam String q) {
        return searchService.suggest(q);
    }

    @GetMapping(value = "/export/csv", produces = "text/csv;charset=UTF-8")
    public void exportCsv(HttpServletResponse response) throws IOException {
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"rovark_araclar.csv\"");
        PrintWriter writer = response.getWriter();
        writer.println("id,marka,model,donanim,yil,kasa,yakit,vites,guc_hp,tuketim_l,menzil_km,bagaj_l,en_dusuk_fiyat_tl");
        carService.streamAllForExport(car -> writer.println(
                car.getId() + ","
                        + csvCell(car.getBrand()) + ","
                        + csvCell(car.getModel()) + ","
                        + csvCell(car.getTrimName()) + ","
                        + car.getModelYear() + ","
                        + csvCell(car.getBodyType()) + ","
                        + csvCell(car.getFuelType()) + ","
                        + csvCell(car.getTransmission()) + ","
                        + car.getHorsepower() + ","
                        + (car.getFuelConsumption() == null ? "" : car.getFuelConsumption()) + ","
                        + (car.getWltpRangeKm() == null ? "" : car.getWltpRangeKm()) + ","
                        + (car.getLuggageLiters() == null ? "" : car.getLuggageLiters()) + ","
                        + car.getMinPrice()
        ));
        writer.flush();
    }

    private static String csvCell(String raw) {
        if (raw == null) return "";
        String safe = raw;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }
}
