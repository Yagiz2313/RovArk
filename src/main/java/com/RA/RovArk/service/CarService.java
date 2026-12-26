package com.RA.RovArk.service;

import com.RA.RovArk.dto.CarDetailDto;
import com.RA.RovArk.dto.CarSummaryDto;
import com.RA.RovArk.dto.FilterOptionsDto;
import com.RA.RovArk.entity.Car;
import com.RA.RovArk.exception.ResourceNotFoundException;
import com.RA.RovArk.repository.CarRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

@Service
public class CarService {

    private final CarRepository carRepository;
    private final SearchService searchService;

    public CarService(CarRepository carRepository, SearchService searchService) {
        this.carRepository = carRepository;
        this.searchService = searchService;
    }

    @Transactional(readOnly = true)
    public CarDetailDto getById(Long id) {
        Car car = carRepository.findWithOffersById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Arac bulunamadi: " + id));
        return buildDetail(car);
    }

    @Transactional(readOnly = true)
    public CarDetailDto getBySlug(String slug) {
        Car car = carRepository.findWithOffersBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Arac bulunamadi: " + slug));
        return buildDetail(car);
    }

    @Transactional(readOnly = true)
    public FilterOptionsDto getFilterOptions() {
        long total = carRepository.count();
        Object[] boundsRow = carRepository.findBounds();
        Object[] bounds = (boundsRow != null && boundsRow.length == 1 && boundsRow[0] instanceof Object[] nested)
                ? nested : boundsRow;

        BigDecimal minPrice = bounds != null && bounds[0] != null ? (BigDecimal) bounds[0] : BigDecimal.ZERO;
        BigDecimal maxPrice = bounds != null && bounds[1] != null ? (BigDecimal) bounds[1] : BigDecimal.ZERO;
        Integer minYear = bounds != null && bounds[2] != null ? ((Number) bounds[2]).intValue() : 2024;
        Integer maxYear = bounds != null && bounds[3] != null ? ((Number) bounds[3]).intValue() : 2026;

        return new FilterOptionsDto(
                total,
                toFacets(carRepository.countByBrand()),
                toFacets(carRepository.countByBodyType()),
                toFacets(carRepository.countByFuelType()),
                toFacets(carRepository.countByTransmission()),
                toFacets(carRepository.countByDrivetrain()),
                minPrice,
                maxPrice,
                minYear,
                maxYear
        );
    }

    @Transactional(readOnly = true)
    public void streamAllForExport(Consumer<Car> consumer) {
        int page = 0;
        Page<Car> slice;
        do {
            slice = carRepository.findAll(PageRequest.of(page++, 200, Sort.by("brand", "model")));
            slice.forEach(consumer);
        } while (slice.hasNext());
    }

    private CarDetailDto buildDetail(Car car) {
        List<Car> similarCars = carRepository.findSimilar(
                car.getId(), car.getBodyType(), car.getMinPrice(), PageRequest.of(0, 4));
        Map<Long, Integer> counts = searchService.loadOfferCounts(similarCars);
        List<CarSummaryDto> similar = similarCars.stream()
                .map(c -> CarMapper.toSummary(c, counts))
                .toList();
        return CarMapper.toDetail(car, similar);
    }

    private List<FilterOptionsDto.FacetItem> toFacets(List<Object[]> rows) {
        return rows.stream()
                .map(r -> new FilterOptionsDto.FacetItem(String.valueOf(r[0]), ((Number) r[1]).longValue()))
                .toList();
    }
}
