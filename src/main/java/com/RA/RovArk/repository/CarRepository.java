package com.RA.RovArk.repository;

import com.RA.RovArk.entity.Car;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface CarRepository extends JpaRepository<Car, Long>, JpaSpecificationExecutor<Car> {

    @EntityGraph(attributePaths = "offers")
    Optional<Car> findWithOffersById(Long id);

    @EntityGraph(attributePaths = "offers")
    Optional<Car> findWithOffersBySlug(String slug);

    @EntityGraph(attributePaths = "offers")
    List<Car> findWithOffersByIdIn(Collection<Long> ids);

    Optional<Car> findByExternalId(String externalId);

    boolean existsBySlug(String slug);

    @Query("SELECT c.brand, COUNT(c) FROM Car c GROUP BY c.brand ORDER BY COUNT(c) DESC, c.brand ASC")
    List<Object[]> countByBrand();

    @Query("SELECT c.bodyType, COUNT(c) FROM Car c GROUP BY c.bodyType ORDER BY COUNT(c) DESC")
    List<Object[]> countByBodyType();

    @Query("SELECT c.fuelType, COUNT(c) FROM Car c GROUP BY c.fuelType ORDER BY COUNT(c) DESC")
    List<Object[]> countByFuelType();

    @Query("SELECT c.transmission, COUNT(c) FROM Car c GROUP BY c.transmission ORDER BY COUNT(c) DESC")
    List<Object[]> countByTransmission();

    @Query("SELECT c.drivetrain, COUNT(c) FROM Car c GROUP BY c.drivetrain ORDER BY COUNT(c) DESC")
    List<Object[]> countByDrivetrain();

    @Query("SELECT MIN(c.minPrice), MAX(c.minPrice), MIN(c.modelYear), MAX(c.modelYear) FROM Car c")
    Object[] findBounds();

    @Query("SELECT COUNT(DISTINCT c.brand) FROM Car c")
    long countDistinctBrands();

    @Query("""
            SELECT c FROM Car c
            WHERE c.id <> :id AND c.bodyType = :bodyType
            ORDER BY ABS(c.minPrice - :price) ASC
            """)
    List<Car> findSimilar(@Param("id") Long id,
                          @Param("bodyType") String bodyType,
                          @Param("price") BigDecimal price,
                          Pageable pageable);

    @Query("""
            SELECT c FROM Car c
            WHERE LOWER(CONCAT(c.brand, ' ', c.model, ' ', COALESCE(c.trimName, ''))) LIKE LOWER(CONCAT('%', :q, '%'))
            ORDER BY c.modelYear DESC, c.minPrice ASC
            """)
    List<Car> quickSuggest(@Param("q") String q, Pageable pageable);
}
