package com.RA.RovArk.repository;

import com.RA.RovArk.entity.CarOffer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface CarOfferRepository extends JpaRepository<CarOffer, Long> {

    @Query("SELECT o.car.id, COUNT(o) FROM CarOffer o WHERE o.car.id IN :carIds GROUP BY o.car.id")
    List<Object[]> countByCarIds(@Param("carIds") Collection<Long> carIds);
}
