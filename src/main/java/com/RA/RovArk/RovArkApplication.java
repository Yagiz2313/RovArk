package com.RA.RovArk;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RovArkApplication {

    public static void main(String[] args) {
        SpringApplication.run(RovArkApplication.class, args);
    }
}
