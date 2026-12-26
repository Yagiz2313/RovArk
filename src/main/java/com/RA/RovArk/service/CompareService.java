package com.RA.RovArk.service;

import com.RA.RovArk.dto.CarDetailDto;
import com.RA.RovArk.dto.CompareResponse;
import com.RA.RovArk.entity.Car;
import com.RA.RovArk.repository.CarRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CompareService {

    private final CarRepository carRepository;

    public CompareService(CarRepository carRepository) {
        this.carRepository = carRepository;
    }

    @Transactional(readOnly = true)
    public CompareResponse compare(List<Long> rawIds) {
        if (rawIds == null || rawIds.isEmpty()) {
            throw new IllegalArgumentException("Karşılaştırmak için en az 1 araç seçmelisiniz.");
        }
        List<Long> ids = rawIds.stream().distinct().limit(4).toList();
        Map<Long, Car> byId = carRepository.findWithOffersByIdIn(ids).stream()
                .collect(Collectors.toMap(Car::getId, Function.identity()));

        List<Car> ordered = ids.stream()
                .map(byId::get)
                .filter(Objects::nonNull)
                .toList();

        List<CarDetailDto> details = ordered.stream()
                .map(c -> CarMapper.toDetail(c, List.of()))
                .toList();

        Map<String, Long> best = new LinkedHashMap<>();
        if (ordered.size() >= 2) {
            pickMinBigDecimal(ordered, Car::getMinPrice).ifPresent(id -> best.put("minPrice", id));
            pickMaxInt(ordered, Car::getHorsepower).ifPresent(id -> best.put("horsepower", id));
            pickMaxInt(ordered, Car::getTorqueNm).ifPresent(id -> best.put("torqueNm", id));
            pickMinBigDecimal(ordered, Car::getZeroToHundred).ifPresent(id -> best.put("zeroToHundred", id));
            pickMaxInt(ordered, Car::getTopSpeedKmh).ifPresent(id -> best.put("topSpeedKmh", id));
            pickMinBigDecimal(ordered, Car::getFuelConsumption).ifPresent(id -> best.put("fuelConsumption", id));
            pickMinBigDecimal(ordered, Car::getElectricConsumption).ifPresent(id -> best.put("electricConsumption", id));
            pickMaxInt(ordered, Car::getWltpRangeKm).ifPresent(id -> best.put("wltpRangeKm", id));
            pickMaxInt(ordered, Car::getLuggageLiters).ifPresent(id -> best.put("luggageLiters", id));
            pickMaxInt(ordered, Car::getNcapStars).ifPresent(id -> best.put("ncapStars", id));
            pickMinInt(ordered, Car::getCo2Gkm).ifPresent(id -> best.put("co2Gkm", id));
        }

        return new CompareResponse(details, best);
    }

    private java.util.Optional<Long> pickMinBigDecimal(List<Car> cars, Function<Car, BigDecimal> getter) {
        List<Car> valid = cars.stream()
                .filter(c -> getter.apply(c) != null && getter.apply(c).compareTo(BigDecimal.ZERO) > 0)
                .toList();
        if (valid.size() < 2) return java.util.Optional.empty();
        Car winner = valid.stream().min(Comparator.comparing(getter)).orElse(null);
        if (winner == null) return java.util.Optional.empty();
        BigDecimal bestVal = getter.apply(winner);
        long tied = valid.stream().filter(c -> getter.apply(c).compareTo(bestVal) == 0).count();
        return tied == 1 ? java.util.Optional.of(winner.getId()) : java.util.Optional.empty();
    }

    private java.util.Optional<Long> pickMaxInt(List<Car> cars, Function<Car, Integer> getter) {
        List<Car> valid = cars.stream()
                .filter(c -> getter.apply(c) != null && getter.apply(c) > 0)
                .toList();
        if (valid.size() < 2) return java.util.Optional.empty();
        Car winner = valid.stream().max(Comparator.comparing(getter)).orElse(null);
        if (winner == null) return java.util.Optional.empty();
        Integer bestVal = getter.apply(winner);
        long tied = valid.stream().filter(c -> bestVal.equals(getter.apply(c))).count();
        return tied == 1 ? java.util.Optional.of(winner.getId()) : java.util.Optional.empty();
    }

    private java.util.Optional<Long> pickMinInt(List<Car> cars, Function<Car, Integer> getter) {
        List<Car> valid = cars.stream()
                .filter(c -> getter.apply(c) != null && getter.apply(c) >= 0)
                .toList();
        if (valid.size() < 2) return java.util.Optional.empty();
        Car winner = valid.stream().min(Comparator.comparing(getter)).orElse(null);
        if (winner == null) return java.util.Optional.empty();
        Integer bestVal = getter.apply(winner);
        long tied = valid.stream().filter(c -> bestVal.equals(getter.apply(c))).count();
        return tied == 1 ? java.util.Optional.of(winner.getId()) : java.util.Optional.empty();
    }
}
