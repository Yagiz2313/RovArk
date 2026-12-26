package com.RA.RovArk.service;

import com.RA.RovArk.entity.Car;
import com.RA.RovArk.entity.CarOffer;
import com.RA.RovArk.entity.SyncLog;
import com.RA.RovArk.repository.CarRepository;
import com.RA.RovArk.repository.SyncLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Component
public class CatalogSeedService implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogSeedService.class);

    private final CarRepository carRepository;
    private final SyncLogRepository syncLogRepository;
    private final ObjectMapper objectMapper;

    public CatalogSeedService(
            CarRepository carRepository,
            SyncLogRepository syncLogRepository,
            ObjectMapper objectMapper) {
        this.carRepository = carRepository;
        this.syncLogRepository = syncLogRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        ClassPathResource resource = new ClassPathResource("data/cars-catalog.json");
        if (!resource.exists()) {
            return;
        }
        if (carRepository.count() > 0) {
            refreshCatalogImages(resource);
            return;
        }

        List<Car> batch = new ArrayList<>();
        try (InputStream in = resource.getInputStream()) {
            JsonNode arr = objectMapper.readTree(in);
            for (JsonNode n : arr) {
                Car car = new Car();
                car.setSlug(n.path("slug").asString());
                car.setExternalId(n.path("externalId").asString(null));
                car.setBrand(n.path("brand").asString());
                car.setModel(n.path("model").asString());
                car.setTrimName(n.path("trimName").asString());
                car.setModelYear(n.path("modelYear").asInt(2025));
                car.setBodyType(n.path("bodyType").asString());
                car.setSegment(n.path("segment").asString("C"));
                car.setFuelType(n.path("fuelType").asString());
                car.setTransmission(n.path("transmission").asString());
                car.setDrivetrain(n.path("drivetrain").asString());
                car.setEngineCc(optInt(n, "engineCc"));
                car.setCylinders(optInt(n, "cylinders"));
                car.setHorsepower(n.path("horsepower").asInt(130));
                car.setTorqueNm(optInt(n, "torqueNm"));
                car.setZeroToHundred(optDec(n, "zeroToHundred"));
                car.setTopSpeedKmh(optInt(n, "topSpeedKmh"));
                car.setFuelConsumption(optDec(n, "fuelConsumption"));
                car.setElectricConsumption(optDec(n, "electricConsumption"));
                car.setWltpRangeKm(optInt(n, "wltpRangeKm"));
                car.setBatteryKwh(optDec(n, "batteryKwh"));
                car.setCo2Gkm(optInt(n, "co2Gkm"));
                car.setLuggageLiters(optInt(n, "luggageLiters"));
                car.setLengthMm(optInt(n, "lengthMm"));
                car.setWidthMm(optInt(n, "widthMm"));
                car.setHeightMm(optInt(n, "heightMm"));
                car.setWeightKg(optInt(n, "weightKg"));
                car.setNcapStars(optInt(n, "ncapStars"));
                car.setImageUrl(n.path("imageUrl").asString("/images/sedan.jpg"));
                car.setDataSource(n.path("dataSource").asString("RovArk Katalog"));
                car.setUpdatedAt(Instant.now());

                BigDecimal min = null;
                BigDecimal sum = BigDecimal.ZERO;
                int count = 0;
                for (JsonNode on : n.path("offers")) {
                    BigDecimal p = on.path("price").decimalValue().setScale(2, RoundingMode.HALF_UP);
                    CarOffer offer = new CarOffer();
                    offer.setSourceName(on.path("sourceName").asString());
                    offer.setOfferType(on.path("offerType").asString());
                    offer.setPrice(p);
                    offer.setSourceUrl(on.path("sourceUrl").asString(null));
                    offer.setCheckedAt(Instant.now());
                    car.addOffer(offer);
                    if (min == null || p.compareTo(min) < 0) min = p;
                    sum = sum.add(p);
                    count++;
                }

                BigDecimal fallbackPrice = n.path("price").decimalValue().setScale(2, RoundingMode.HALF_UP);
                car.setMinPrice(min != null ? min : fallbackPrice);
                car.setAvgPrice(count > 0
                        ? sum.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP)
                        : fallbackPrice);
                batch.add(car);
            }
        }

        carRepository.saveAll(batch);

        SyncLog seedLog = new SyncLog();
        seedLog.setProvider("RovArk Katalog");
        seedLog.setQueryLabel("Başlangıç Veri Yüklemesi");
        seedLog.setFetchedCount(batch.size());
        seedLog.setSavedCount(batch.size());
        seedLog.setStatus("OK");
        seedLog.setMessage(batch.size() + " model başlangıç kataloğundan yüklendi.");
        syncLogRepository.save(seedLog);

        log.info("Loaded {} vehicles into RovArk catalog", batch.size());
    }

    private void refreshCatalogImages(ClassPathResource resource) throws Exception {
        java.util.Map<String, String> imageBySlug = new java.util.HashMap<>();
        try (InputStream in = resource.getInputStream()) {
            JsonNode arr = objectMapper.readTree(in);
            for (JsonNode n : arr) {
                String slug = n.path("slug").asString("");
                String img = n.path("imageUrl").asString("");
                if (!slug.isEmpty() && !img.isEmpty()) {
                    imageBySlug.put(slug, img);
                }
            }
        }
        List<Car> updated = new ArrayList<>();
        for (Car car : carRepository.findAll()) {
            String next = imageBySlug.get(car.getSlug());
            if (next != null && !next.equals(car.getImageUrl())) {
                car.setImageUrl(next);
                updated.add(car);
            }
        }
        if (!updated.isEmpty()) {
            carRepository.saveAll(updated);
            log.info("Updated {} vehicle images from catalog", updated.size());
        }
    }

    private Integer optInt(JsonNode n, String key) {
        JsonNode v = n.path(key);
        return v.isMissingNode() || v.isNull() ? null : v.asInt();
    }

    private BigDecimal optDec(JsonNode n, String key) {
        JsonNode v = n.path(key);
        return v.isMissingNode() || v.isNull() ? null : v.decimalValue();
    }
}
