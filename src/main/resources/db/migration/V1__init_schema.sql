CREATE TABLE cars (
    id                 BIGINT        NOT NULL AUTO_INCREMENT,
    slug               VARCHAR(180)  NOT NULL,
    external_id        VARCHAR(120)  NULL,
    brand              VARCHAR(80)   NOT NULL,
    model              VARCHAR(120)  NOT NULL,
    trim_name          VARCHAR(140)  NULL,
    model_year         INT           NOT NULL,
    body_type          VARCHAR(40)   NOT NULL,
    segment            VARCHAR(16)   NULL,
    fuel_type          VARCHAR(40)   NOT NULL,
    transmission       VARCHAR(40)   NOT NULL,
    drivetrain         VARCHAR(40)   NOT NULL,
    engine_cc          INT           NULL,
    cylinders          INT           NULL,
    horsepower         INT           NOT NULL,
    torque_nm          INT           NULL,
    zero_to_hundred    DECIMAL(4, 1) NULL,
    top_speed_kmh      INT           NULL,
    fuel_consumption   DECIMAL(4, 1) NULL,
    electric_consumption DECIMAL(4, 1) NULL,
    wltp_range_km      INT           NULL,
    battery_kwh        DECIMAL(5, 1) NULL,
    co2_gkm            INT           NULL,
    luggage_liters     INT           NULL,
    length_mm          INT           NULL,
    width_mm           INT           NULL,
    height_mm          INT           NULL,
    weight_kg          INT           NULL,
    ncap_stars         INT           NULL,
    min_price          DECIMAL(14, 2) NOT NULL,
    avg_price          DECIMAL(14, 2) NOT NULL,
    image_url          VARCHAR(300)  NOT NULL,
    data_source        VARCHAR(80)   NOT NULL,
    updated_at         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uq_cars_slug UNIQUE (slug),
    CONSTRAINT uq_cars_external UNIQUE (external_id)
);

CREATE INDEX idx_cars_brand     ON cars (brand);
CREATE INDEX idx_cars_body      ON cars (body_type);
CREATE INDEX idx_cars_fuel      ON cars (fuel_type);
CREATE INDEX idx_cars_price     ON cars (min_price);
CREATE INDEX idx_cars_year      ON cars (model_year);

CREATE TABLE car_offers (
    id          BIGINT         NOT NULL AUTO_INCREMENT,
    car_id      BIGINT         NOT NULL,
    source_name VARCHAR(80)    NOT NULL,
    offer_type  VARCHAR(40)    NOT NULL,
    price       DECIMAL(14, 2) NOT NULL,
    source_url  VARCHAR(300)   NULL,
    checked_at  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_offers_car FOREIGN KEY (car_id) REFERENCES cars (id) ON DELETE CASCADE
);

CREATE INDEX idx_offers_car_price ON car_offers (car_id, price);

CREATE TABLE sync_logs (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    provider      VARCHAR(60)  NOT NULL,
    query_label   VARCHAR(120) NOT NULL,
    fetched_count INT          NOT NULL,
    saved_count   INT          NOT NULL,
    status        VARCHAR(20)  NOT NULL,
    message       VARCHAR(400) NULL,
    ran_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
);
