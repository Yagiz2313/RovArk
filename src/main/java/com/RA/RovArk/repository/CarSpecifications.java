package com.RA.RovArk.repository;

import com.RA.RovArk.dto.CarSearchFilter;
import com.RA.RovArk.entity.Car;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class CarSpecifications {

    private CarSpecifications() {
    }

    public static Specification<Car> byFilter(CarSearchFilter f) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (f.q() != null && !f.q().isBlank()) {
                String[] tokens = f.q().trim().toLowerCase(Locale.ROOT).split("\\s+");
                Expression<String> combined = cb.lower(cb.concat(
                        cb.concat(cb.concat(root.get("brand"), " "),
                                cb.concat(root.get("model"), " ")),
                        cb.concat(cb.coalesce(root.get("trimName"), ""),
                                cb.concat(" ", cb.concat(root.get("fuelType"), cb.concat(" ", root.get("bodyType")))))
                ));
                for (String token : tokens) {
                    if (!token.isEmpty()) {
                        String escaped = token.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                        predicates.add(cb.like(combined, "%" + escaped + "%", '\\'));
                    }
                }
            }

            if (notEmpty(f.brands())) {
                predicates.add(root.get("brand").in(f.brands()));
            }
            if (notEmpty(f.bodyTypes())) {
                predicates.add(root.get("bodyType").in(f.bodyTypes()));
            }
            if (notEmpty(f.fuelTypes())) {
                predicates.add(root.get("fuelType").in(f.fuelTypes()));
            }
            if (notEmpty(f.transmissions())) {
                predicates.add(root.get("transmission").in(f.transmissions()));
            }
            if (notEmpty(f.drivetrains())) {
                predicates.add(root.get("drivetrain").in(f.drivetrains()));
            }
            if (f.minPrice() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("minPrice"), f.minPrice()));
            }
            if (f.maxPrice() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("minPrice"), f.maxPrice()));
            }
            if (f.minHp() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("horsepower"), f.minHp()));
            }
            if (f.minYear() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("modelYear"), f.minYear()));
            }
            if (f.maxYear() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("modelYear"), f.maxYear()));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static boolean notEmpty(List<String> list) {
        return list != null && !list.isEmpty();
    }
}
