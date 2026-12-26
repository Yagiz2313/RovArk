package com.RA.RovArk.service;

import com.RA.RovArk.dto.CarDetailDto;
import com.RA.RovArk.dto.CarOfferDto;
import com.RA.RovArk.dto.CarSummaryDto;
import com.RA.RovArk.entity.Car;
import com.RA.RovArk.entity.CarOffer;

import java.util.List;
import java.util.Map;

public final class CarMapper {

    private CarMapper() {
    }

    public static CarSummaryDto toSummary(Car car, int offerCount) {
        return new CarSummaryDto(
                car.getId(),
                car.getSlug(),
                car.getBrand(),
                car.getModel(),
                car.getTrimName(),
                car.getModelYear(),
                car.getBodyType(),
                car.getSegment(),
                car.getFuelType(),
                car.getTransmission(),
                car.getDrivetrain(),
                car.getHorsepower(),
                car.getZeroToHundred(),
                car.getFuelConsumption(),
                car.getElectricConsumption(),
                car.getWltpRangeKm(),
                car.getLuggageLiters(),
                car.getNcapStars(),
                car.getMinPrice(),
                car.getAvgPrice(),
                offerCount,
                car.getImageUrl(),
                car.getDataSource()
        );
    }

    public static CarSummaryDto toSummary(Car car, Map<Long, Integer> offerCounts) {
        return toSummary(car, offerCounts.getOrDefault(car.getId(), 0));
    }

    public static CarOfferDto toOfferDto(CarOffer o) {
        return new CarOfferDto(
                o.getId(),
                o.getSourceName(),
                o.getOfferType(),
                o.getPrice(),
                o.getSourceUrl(),
                o.getCheckedAt()
        );
    }

    public static CarDetailDto toDetail(Car car, List<CarSummaryDto> similar) {
        List<CarOfferDto> offers = car.getOffers().stream()
                .map(CarMapper::toOfferDto)
                .toList();
        return new CarDetailDto(
                car.getId(),
                car.getSlug(),
                car.getBrand(),
                car.getModel(),
                car.getTrimName(),
                car.getModelYear(),
                car.getBodyType(),
                car.getSegment(),
                car.getFuelType(),
                car.getTransmission(),
                car.getDrivetrain(),
                car.getEngineCc(),
                car.getCylinders(),
                car.getHorsepower(),
                car.getTorqueNm(),
                car.getZeroToHundred(),
                car.getTopSpeedKmh(),
                car.getFuelConsumption(),
                car.getElectricConsumption(),
                car.getWltpRangeKm(),
                car.getBatteryKwh(),
                car.getCo2Gkm(),
                car.getLuggageLiters(),
                car.getLengthMm(),
                car.getWidthMm(),
                car.getHeightMm(),
                car.getWeightKg(),
                car.getNcapStars(),
                car.getMinPrice(),
                car.getAvgPrice(),
                car.getImageUrl(),
                car.getDataSource(),
                car.getUpdatedAt(),
                offers,
                similar
        );
    }
}
