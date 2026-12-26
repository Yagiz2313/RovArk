package com.RA.RovArk.service;

import com.RA.RovArk.dto.SyncResultDto;
import com.RA.RovArk.entity.Car;
import com.RA.RovArk.entity.CarOffer;
import com.RA.RovArk.entity.SyncLog;
import com.RA.RovArk.repository.CarOfferRepository;
import com.RA.RovArk.repository.CarRepository;
import com.RA.RovArk.repository.SyncLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class MarketSyncService {

    private static final Logger log = LoggerFactory.getLogger(MarketSyncService.class);
    private static final double MPG_TO_L_PER_100KM = 235.215;

    private static final Set<String> PREMIUM_BRANDS = Set.of(
            "bmw", "mercedes-benz", "audi", "porsche", "volvo", "lexus", "land rover",
            "jaguar", "alfa romeo", "maserati", "infiniti", "cadillac", "acura", "genesis", "tesla"
    );

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final CarRepository carRepository;
    private final CarOfferRepository offerRepository;
    private final SyncLogRepository syncLogRepository;
    private final String openDataSoftUrl;
    private final String nhtsaUrl;

    public MarketSyncService(
            RestClient externalRestClient,
            ObjectMapper objectMapper,
            CarRepository carRepository,
            CarOfferRepository offerRepository,
            SyncLogRepository syncLogRepository,
            @Value("${rovark.sync.opendatasoft-url}") String openDataSoftUrl,
            @Value("${rovark.sync.nhtsa-url}") String nhtsaUrl) {
        this.restClient = externalRestClient;
        this.objectMapper = objectMapper;
        this.carRepository = carRepository;
        this.offerRepository = offerRepository;
        this.syncLogRepository = syncLogRepository;
        this.openDataSoftUrl = openDataSoftUrl;
        this.nhtsaUrl = nhtsaUrl;
    }

    @Transactional(readOnly = true)
    public SyncResultDto.MarketStatusDto getStatus() {
        List<SyncResultDto.SyncLogItem> logs = syncLogRepository.findTop12ByOrderByRanAtDesc().stream()
                .map(s -> new SyncResultDto.SyncLogItem(
                        s.getId(), s.getProvider(), s.getQueryLabel(),
                        s.getFetchedCount(), s.getSavedCount(),
                        s.getStatus(), s.getMessage(), s.getRanAt()))
                .toList();
        return new SyncResultDto.MarketStatusDto(
                carRepository.count(),
                carRepository.countDistinctBrands(),
                offerRepository.count(),
                logs
        );
    }

    @Transactional
    public SyncResultDto syncFromOpenDataSoft(String make, int limit) {
        int safeLimit = Math.min(Math.max(limit, 5), 50);
        String cleanMake = make == null ? "" : make.trim();
        String queryLabel = cleanMake.isEmpty() ? "Tüm Markalar (Son Modeller)" : cleanMake;

        UriComponentsBuilder uriBuilder = UriComponentsBuilder.fromUriString(openDataSoftUrl)
                .queryParam("limit", safeLimit)
                .queryParam("order_by", "year DESC");
        if (!cleanMake.isEmpty()) {
            String safeWhere = cleanMake.replace("'", "");
            uriBuilder.queryParam("where", "make='" + safeWhere + "'");
        }

        int fetched = 0;
        int saved = 0;
        String status = "OK";
        String message;

        try {
            URI uri = uriBuilder.build().encode().toUri();
            String raw = restClient.get().uri(uri).retrieve().body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            JsonNode results = root.path("results");

            Set<String> seenInBatch = new LinkedHashSet<>();
            for (JsonNode row : results) {
                fetched++;
                String brand = text(row, "make");
                String model = text(row, "model");
                String baseModel = text(row, "basemodel");
                int year = parseInt(text(row, "year"), 2025);
                if (brand.isEmpty() || model.isEmpty() || year < 2018) {
                    continue;
                }

                String extId = "ods-" + text(row, "id");
                String dedupeKey = (brand + "|" + (baseModel.isEmpty() ? model : baseModel) + "|" + year).toLowerCase(Locale.ROOT);
                if (!seenInBatch.add(dedupeKey) || carRepository.findByExternalId(extId).isPresent()) {
                    continue;
                }

                Car car = mapOpenDataSoftRow(row, extId, brand, model, baseModel, year);
                if (carRepository.existsBySlug(car.getSlug())) {
                    car.setSlug(car.getSlug() + "-" + text(row, "id"));
                }
                carRepository.save(car);
                saved++;
            }
            message = saved > 0
                    ? saved + " yeni model kataloğa eklendi."
                    : "Çekilen kayıtlar katalogda zaten mevcut.";
        } catch (Exception ex) {
            log.warn("OpenDataSoft sync failed for '{}': {}", queryLabel, ex.getMessage());
            status = "ERROR";
            message = "Dış API yanıt vermedi: " + ex.getMessage();
        }

        SyncLog entry = new SyncLog();
        entry.setProvider("OpenDataSoft EPA");
        entry.setQueryLabel(queryLabel);
        entry.setFetchedCount(fetched);
        entry.setSavedCount(saved);
        entry.setStatus(status);
        entry.setMessage(message);
        syncLogRepository.save(entry);

        return new SyncResultDto(
                entry.getProvider(),
                queryLabel,
                fetched,
                saved,
                carRepository.count(),
                status,
                message,
                entry.getRanAt()
        );
    }

    public List<String> fetchNhtsaModels(String make) {
        if (make == null || make.isBlank()) {
            return List.of();
        }
        try {
            URI uri = UriComponentsBuilder.fromUriString(nhtsaUrl)
                    .path("/GetModelsForMake/{make}")
                    .queryParam("format", "json")
                    .buildAndExpand(make.trim())
                    .encode()
                    .toUri();
            String raw = restClient.get().uri(uri).retrieve().body(String.class);
            JsonNode results = objectMapper.readTree(raw).path("Results");
            List<String> models = new ArrayList<>();
            for (JsonNode n : results) {
                String name = text(n, "Model_Name");
                if (!name.isEmpty()) {
                    models.add(name);
                }
            }
            return models.stream().distinct().sorted().limit(80).toList();
        } catch (Exception ex) {
            log.warn("NHTSA lookup failed for '{}': {}", make, ex.getMessage());
            return List.of();
        }
    }

    private Car mapOpenDataSoftRow(JsonNode row, String extId, String brand, String rawModel, String baseModel, int year) {
        String displayModel = baseModel.isEmpty() ? rawModel : baseModel;
        String trim = rawModel.equalsIgnoreCase(displayModel) ? "" : rawModel.replace(displayModel, "").trim();

        String fuel = mapFuel(text(row, "fueltype1"), text(row, "atvtype"));
        String body = mapBody(text(row, "vclass"), fuel);
        String trans = mapTransmission(text(row, "trany"));
        String drive = mapDrive(text(row, "drive"));

        double displL = row.path("displ").asDouble(0.0);
        Integer engineCc = "Elektrik".equals(fuel) || displL <= 0 ? null : (int) Math.round(displL * 1000.0);
        Integer cylinders = row.path("cylinders").asInt(0);
        if (cylinders <= 0 || "Elektrik".equals(fuel)) {
            cylinders = null;
        }

        boolean turbo = "T".equalsIgnoreCase(text(row, "tcharger"));
        int hp = estimateHorsepower(fuel, displL, cylinders, turbo, body);
        int torque = (int) Math.round(hp * ("Dizel".equals(fuel) ? 2.1 : "Elektrik".equals(fuel) ? 1.85 : 1.45));

        int combMpg = row.path("comb08").asInt(0);
        BigDecimal fuelCons = null;
        BigDecimal elecCons = null;
        Integer rangeKm = null;

        if ("Elektrik".equals(fuel)) {
            int rangeMi = row.path("range").asInt(0);
            rangeKm = rangeMi > 0 ? (int) Math.round(rangeMi * 1.609) : 460;
            elecCons = combMpg > 0
                    ? BigDecimal.valueOf(2090.0 / combMpg).setScale(1, RoundingMode.HALF_UP)
                    : BigDecimal.valueOf(16.8);
        } else if (combMpg > 0) {
            fuelCons = BigDecimal.valueOf(MPG_TO_L_PER_100KM / combMpg).setScale(1, RoundingMode.HALF_UP);
        }

        int co2 = row.path("co2").asInt(-1);
        Integer co2Gkm = co2 >= 0 ? (int) Math.round(co2 / 1.609) : ("Elektrik".equals(fuel) ? 0 : null);

        BigDecimal basePrice = estimateReferencePrice(brand, body, fuel, hp, year);
        BigDecimal avgPrice = basePrice.multiply(BigDecimal.valueOf(1.04)).setScale(0, RoundingMode.HALF_UP);

        Car car = new Car();
        car.setExternalId(extId);
        car.setBrand(brand);
        car.setModel(displayModel);
        car.setTrimName(trim.isEmpty() ? buildDefaultTrim(displL, fuel, trans) : trim);
        car.setModelYear(year);
        car.setSlug(slugify(brand + "-" + displayModel + "-" + year + "-" + car.getTrimName()));
        car.setBodyType(body);
        car.setSegment(inferSegment(body, brand));
        car.setFuelType(fuel);
        car.setTransmission(trans);
        car.setDrivetrain(drive);
        car.setEngineCc(engineCc);
        car.setCylinders(cylinders);
        car.setHorsepower(hp);
        car.setTorqueNm(torque);
        car.setZeroToHundred(estimateZeroToHundred(hp, body));
        car.setTopSpeedKmh(Math.min(250, 165 + hp / 4));
        car.setFuelConsumption(fuelCons);
        car.setElectricConsumption(elecCons);
        car.setWltpRangeKm(rangeKm);
        car.setBatteryKwh("Elektrik".equals(fuel) ? BigDecimal.valueOf(68.0) : null);
        car.setCo2Gkm(co2Gkm);
        car.setLuggageLiters(defaultLuggage(body));
        car.setNcapStars(5);
        car.setMinPrice(basePrice);
        car.setAvgPrice(avgPrice);
        car.setImageUrl(resolveLiveImage(brand, displayModel, body, fuel));
        car.setDataSource("OpenDataSoft EPA");
        car.setUpdatedAt(Instant.now());

        addOffer(car, "OpenDataSoft EPA Referans", "Tahmini Liste", basePrice,
                "https://public.opendatasoft.com/explore/dataset/all-vehicles-model/");
        addOffer(car, "Piyasa 0 km Ortalaması", "Bayi Ort.", avgPrice, null);
        return car;
    }

    private void addOffer(Car car, String source, String type, BigDecimal price, String url) {
        CarOffer offer = new CarOffer();
        offer.setSourceName(source);
        offer.setOfferType(type);
        offer.setPrice(price);
        offer.setSourceUrl(url);
        offer.setCheckedAt(Instant.now());
        car.addOffer(offer);
    }

    private String mapFuel(String fuel1, String atv) {
        String combined = (fuel1 + " " + atv).toLowerCase(Locale.ROOT);
        if (combined.contains("plug-in")) return "Plug-in Hibrit";
        if (combined.contains("electric") || combined.contains("ev")) return "Elektrik";
        if (combined.contains("hybrid")) return "Hibrit";
        if (combined.contains("diesel")) return "Dizel";
        return "Benzin";
    }

    private String mapBody(String vclass, String fuel) {
        String v = vclass.toLowerCase(Locale.ROOT);
        if (v.contains("pickup")) return "Pick-up";
        if (v.contains("sport utility") || v.contains("suv")) return "Elektrik".equals(fuel) ? "Crossover" : "SUV";
        if (v.contains("wagon")) return "Station Wagon";
        if (v.contains("minivan") || v.contains("van")) return "MPV";
        if (v.contains("two seater") || v.contains("subcompact")) return "Coupe";
        if (v.contains("compact")) return "Hatchback";
        return "Sedan";
    }

    private String mapTransmission(String trany) {
        String t = trany.toLowerCase(Locale.ROOT);
        if (t.contains("manual")) return "Manuel";
        if (t.contains("am") || t.contains("dct") || t.contains("dsg")) return "Yarı Otomatik";
        return "Otomatik";
    }

    private String mapDrive(String drive) {
        String d = drive.toLowerCase(Locale.ROOT);
        if (d.contains("all-wheel") || d.contains("4-wheel") || d.contains("4wd") || d.contains("awd")) return "4x4";
        if (d.contains("rear")) return "Arkadan İtiş";
        return "Önden Çekiş";
    }

    private int estimateHorsepower(String fuel, double displ, Integer cyl, boolean turbo, String body) {
        if ("Elektrik".equals(fuel)) {
            return "SUV".equals(body) || "Crossover".equals(body) ? 245 : 204;
        }
        double base = displ > 0 ? displ * (turbo ? 105.0 : 76.0) : 135.0;
        if (cyl != null && cyl >= 6) base += 30;
        if ("Hibrit".equals(fuel) || "Plug-in Hibrit".equals(fuel)) base += 28;
        return Math.max(90, Math.min(580, (int) Math.round(base)));
    }

    private BigDecimal estimateZeroToHundred(int hp, String body) {
        double weightFactor = ("SUV".equals(body) || "Pick-up".equals(body)) ? 1.15 : 1.0;
        double sec = Math.max(3.4, Math.min(13.5, (1450.0 / hp) * weightFactor));
        return BigDecimal.valueOf(sec).setScale(1, RoundingMode.HALF_UP);
    }

    private BigDecimal estimateReferencePrice(String brand, String body, String fuel, int hp, int year) {
        long price = 1_380_000L;
        if (PREMIUM_BRANDS.contains(brand.toLowerCase(Locale.ROOT))) price += 1_450_000L;
        if ("SUV".equals(body) || "Pick-up".equals(body)) price += 380_000L;
        if ("Elektrik".equals(fuel) || "Plug-in Hibrit".equals(fuel)) price += 320_000L;
        price += Math.max(0, hp - 110) * 6_500L;
        price += Math.max(0, year - 2022) * 85_000L;
        long rounded = Math.round(price / 5_000.0) * 5_000L;
        return BigDecimal.valueOf(rounded).setScale(2, RoundingMode.HALF_UP);
    }

    private String resolveLiveImage(String brand, String model, String body, String fuel) {
        try {
            String title = (brand + "_" + model).trim().replace(' ', '_');
            URI uri = UriComponentsBuilder.fromUriString("https://en.wikipedia.org/api/rest_v1/page/summary/{title}")
                    .buildAndExpand(title)
                    .encode()
                    .toUri();
            String raw = restClient.get().uri(uri).retrieve().body(String.class);
            String thumb = objectMapper.readTree(raw).path("thumbnail").path("source").asString("");
            if (!thumb.isEmpty() && !thumb.toLowerCase(Locale.ROOT).endsWith(".svg.png")) {
                return thumb;
            }
        } catch (Exception ignored) {
            // fall back to local category image
        }
        return resolveImage(body, fuel, brand);
    }

    private String resolveImage(String body, String fuel, String brand) {
        if ("Elektrik".equals(fuel) && ("SUV".equals(body) || "Crossover".equals(body))) return "/images/ev.jpg";
        if ("Sedan".equals(body) && PREMIUM_BRANDS.contains(brand.toLowerCase(Locale.ROOT))) return "/images/exec-sedan.jpg";
        return switch (body) {
            case "SUV" -> "/images/suv.jpg";
            case "Crossover" -> "/images/crossover.jpg";
            case "Hatchback" -> "/images/hatchback.jpg";
            case "Coupe" -> "/images/coupe.jpg";
            case "Station Wagon" -> "/images/wagon.jpg";
            case "Pick-up" -> "/images/pickup.jpg";
            case "MPV" -> "/images/mpv.jpg";
            default -> "/images/sedan.jpg";
        };
    }

    private String inferSegment(String body, String brand) {
        if (PREMIUM_BRANDS.contains(brand.toLowerCase(Locale.ROOT))) return "D";
        return switch (body) {
            case "Hatchback" -> "B";
            case "Coupe" -> "S";
            case "Pick-up" -> "T";
            default -> "C";
        };
    }

    private int defaultLuggage(String body) {
        return switch (body) {
            case "SUV" -> 520;
            case "Crossover" -> 430;
            case "Station Wagon" -> 585;
            case "Hatchback" -> 355;
            case "Coupe" -> 320;
            case "MPV" -> 640;
            case "Pick-up" -> 950;
            default -> 480;
        };
    }

    private String buildDefaultTrim(double displL, String fuel, String trans) {
        if ("Elektrik".equals(fuel)) return "EV " + trans;
        if (displL > 0) return String.format(Locale.US, "%.1f %s", displL, fuel);
        return fuel + " " + trans;
    }

    private String text(JsonNode node, String field) {
        JsonNode v = node.path(field);
        return v.isMissingNode() || v.isNull() ? "" : v.asString("").trim();
    }

    private int parseInt(String s, int fallback) {
        try {
            return Integer.parseInt(s);
        } catch (Exception e) {
            return fallback;
        }
    }

    public static String slugify(String input) {
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('ı', 'i')
                .replace('İ', 'i')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        return normalized.length() > 165 ? normalized.substring(0, 165) : normalized;
    }
}
