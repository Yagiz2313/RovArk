package com.RA.RovArk.repository;

import com.RA.RovArk.entity.SyncLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SyncLogRepository extends JpaRepository<SyncLog, Long> {
    List<SyncLog> findTop12ByOrderByRanAtDesc();
}
