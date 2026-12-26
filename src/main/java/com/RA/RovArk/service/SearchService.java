package com.RA.RovArk.service;

import com.RA.RovArk.dto.CarSearchFilter;
import com.RA.RovArk.dto.CarSummaryDto;
import com.RA.RovArk.entity.Car;
import com.RA.RovArk.repository.CarOfferRepository;
import com.RA.RovArk.repository.CarRepository;
import com.RA.RovArk.repository.CarSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class SearchService {

    private final CarRepository carRepository;
    private final CarOfferRepository offerRepository;

    public SearchService(CarRepository carRepository, CarOfferRepository offerRepository) {
        this.carRepository = carRepository;
        this.offerRepository = offerRepository;
    }

    @Transactional(readOnly = true)
    public Page<CarSummaryDto> search(CarSearchFilter filter) {
        if (filter.minPrice() != null && filter.maxPrice() != null
                && filter.minPrice().compareTo(filter.maxPrice()) > 0) {
            throw new IllegalArgumentException("Minimum fiyat maksimum fiyattan büyük olamaz.");
        }

        PageRequest pageable = PageRequest.of(filter.safePage(), filter.safeSize(), resolveSort(filter.sort()));
        Page<Car> page = carRepository.findAll(CarSpecifications.byFilter(filter), pageable);
        Map<Long, Integer> counts = loadOfferCounts(page.getContent());
        return page.map(car -> CarMapper.toSummary(car, counts));
    }

    @Transactional(readOnly = true)
    public List<CarSummaryDto> suggest(String query) {
        if (query == null || query.trim().length() < 2) {
            return List.of();
        }
        List<Car> cars = carRepository.quickSuggest(query.trim(), PageRequest.of(0, 8));
        Map<Long, Integer> counts = loadOfferCounts(cars);
        return cars.stream().map(c -> CarMapper.toSummary(c, counts)).toList();
    }

    Map<Long, Integer> loadOfferCounts(List<Car> cars) {
        if (cars.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = cars.stream().map(Car::getId).toList();
        Map<Long, Integer> map = new HashMap<>();
        for (Object[] row : offerRepository.countByCarIds(ids)) {
            map.put((Long) row[0], ((Number) row[1]).intValue());
        }
        return map;
    }

    private Sort resolveSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Order.desc("modelYear"), Sort.Order.asc("minPrice"));
        }
        return switch (sort) {
            case "price_asc" -> Sort.by(Sort.Order.asc("minPrice"), Sort.Order.asc("brand"));
            case "price_desc" -> Sort.by(Sort.Order.desc("minPrice"), Sort.Order.asc("brand"));
            case "hp_desc" -> Sort.by(Sort.Order.desc("horsepower"), Sort.Order.asc("minPrice"));
            case "economy" -> Sort.by(Sort.Order.asc("fuelConsumption").nullsLast(), Sort.Order.asc("minPrice"));
            case "range_desc" -> Sort.by(Sort.Order.desc("wltpRangeKm").nullsLast(), Sort.Order.asc("minPrice"));
            case "luggage_desc" -> Sort.by(Sort.Order.desc("luggageLiters").nullsLast(), Sort.Order.asc("minPrice"));
            case "year_desc" -> Sort.by(Sort.Order.desc("modelYear"), Sort.Order.asc("minPrice"));
            case "brand_asc" -> Sort.by(Sort.Order.asc("brand"), Sort.Order.asc("model"));
            default -> Sort.by(Sort.Order.desc("modelYear"), Sort.Order.asc("minPrice"));
        };
    }
}
