package com.RA.RovArk.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "sync_logs")
@Getter
@Setter
public class SyncLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String provider;

    @Column(name = "query_label", nullable = false, length = 120)
    private String queryLabel;

    @Column(name = "fetched_count", nullable = false)
    private Integer fetchedCount;

    @Column(name = "saved_count", nullable = false)
    private Integer savedCount;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(length = 400)
    private String message;

    @Column(name = "ran_at", nullable = false)
    private Instant ranAt = Instant.now();
}
