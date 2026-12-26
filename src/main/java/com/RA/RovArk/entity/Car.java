package com.RA.RovArk.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Entity
@Table(name = "cars")
@Getter
@Setter
public class Car {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 180)
    private String slug;

    @Column(name = "external_id", unique = true, length = 120)
    private String externalId;

    @Column(nullable = false, length = 80)
    private String brand;

    @Column(nullable = false, length = 120)
    private String model;

    @Column(name = "trim_name", length = 140)
    private String trimName;

    @Column(name = "model_year", nullable = false)
    private Integer modelYear;

    @Column(name = "body_type", nullable = false, length = 40)
    private String bodyType;

    @Column(length = 16)
    private String segment;

    @Column(name = "fuel_type", nullable = false, length = 40)
    private String fuelType;

    @Column(nullable = false, length = 40)
    private String transmission;

    @Column(nullable = false, length = 40)
    private String drivetrain;

    @Column(name = "engine_cc")
    private Integer engineCc;

    private Integer cylinders;

    @Column(nullable = false)
    private Integer horsepower;

    @Column(name = "torque_nm")
    private Integer torqueNm;

    @Column(name = "zero_to_hundred", precision = 4, scale = 1)
    private BigDecimal zeroToHundred;

    @Column(name = "top_speed_kmh")
    private Integer topSpeedKmh;

    @Column(name = "fuel_consumption", precision = 4, scale = 1)
    private BigDecimal fuelConsumption;

    @Column(name = "electric_consumption", precision = 4, scale = 1)
    private BigDecimal electricConsumption;

    @Column(name = "wltp_range_km")
    private Integer wltpRangeKm;

    @Column(name = "battery_kwh", precision = 5, scale = 1)
    private BigDecimal batteryKwh;

    @Column(name = "co2_gkm")
    private Integer co2Gkm;

    @Column(name = "luggage_liters")
    private Integer luggageLiters;

    @Column(name = "length_mm")
    private Integer lengthMm;

    @Column(name = "width_mm")
    private Integer widthMm;

    @Column(name = "height_mm")
    private Integer heightMm;

    @Column(name = "weight_kg")
    private Integer weightKg;

    @Column(name = "ncap_stars")
    private Integer ncapStars;

    @Column(name = "min_price", nullable = false, precision = 14, scale = 2)
    private BigDecimal minPrice;

    @Column(name = "avg_price", nullable = false, precision = 14, scale = 2)
    private BigDecimal avgPrice;

    @Column(name = "image_url", nullable = false, length = 300)
    private String imageUrl;

    @Column(name = "data_source", nullable = false, length = 80)
    private String dataSource;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @OneToMany(mappedBy = "car", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("price ASC")
    private List<CarOffer> offers = new ArrayList<>();

    public void addOffer(CarOffer offer) {
        offer.setCar(this);
        this.offers.add(offer);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Car other)) return false;
        return id != null && Objects.equals(id, other.id);
    }

    @Override
    public int hashCode() {
        return getClass().hashCode();
    }
}
