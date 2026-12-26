package com.RA.RovArk;

import com.RA.RovArk.entity.Car;
import com.RA.RovArk.repository.CarRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RovArkApiTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CarRepository carRepository;

    @Test
    void seedLoadsFullCatalogAndFacets() throws Exception {
        mockMvc.perform(get("/api/cars/filters"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCars", greaterThanOrEqualTo(200)))
                .andExpect(jsonPath("$.brands.length()", greaterThanOrEqualTo(35)))
                .andExpect(jsonPath("$.bodyTypes.length()", greaterThanOrEqualTo(7)))
                .andExpect(jsonPath("$.fuelTypes.length()", greaterThanOrEqualTo(5)))
                .andExpect(jsonPath("$.minPrice", notNullValue()))
                .andExpect(jsonPath("$.maxPrice", notNullValue()));
    }

    @Test
    void multiFacetSearchFiltersAndSorts() throws Exception {
        mockMvc.perform(get("/api/cars")
                        .param("brand", "Toyota")
                        .param("fuelType", "Hibrit")
                        .param("sort", "price_asc")
                        .param("size", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()", greaterThan(0)))
                .andExpect(jsonPath("$.content[0].brand", is("Toyota")))
                .andExpect(jsonPath("$.content[0].fuelType", is("Hibrit")))
                .andExpect(jsonPath("$.content[0].offerCount", greaterThanOrEqualTo(1)));
    }

    @Test
    void invalidPriceRangeReturnsBadRequest() throws Exception {
        mockMvc.perform(get("/api/cars")
                        .param("minPrice", "5000000")
                        .param("maxPrice", "1000000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
    }

    @Test
    void quickSuggestReturnsMatchingModels() throws Exception {
        mockMvc.perform(get("/api/cars/suggest").param("q", "Corolla"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThan(0)))
                .andExpect(jsonPath("$[0].brand", is("Toyota")));
    }

    @Test
    void detailByIdAndSlugReturnsOffersAndSimilar() throws Exception {
        Car sample = carRepository.findAll().stream().findFirst().orElseThrow();

        mockMvc.perform(get("/api/cars/{id}", sample.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(sample.getId().intValue())))
                .andExpect(jsonPath("$.offers.length()", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/cars/slug/{slug}", sample.getSlug()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug", is(sample.getSlug())));
    }

    @Test
    void missingCarReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/cars/{id}", 9999999L))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)));
    }

    @Test
    void compareReturnsOrderedCarsAndBestMetrics() throws Exception {
        List<Car> cars = carRepository.findAll().stream().limit(3).toList();
        mockMvc.perform(get("/api/compare")
                        .param("ids", String.valueOf(cars.get(0).getId()))
                        .param("ids", String.valueOf(cars.get(1).getId()))
                        .param("ids", String.valueOf(cars.get(2).getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cars", hasSize(3)))
                .andExpect(jsonPath("$.bestByMetric.minPrice", notNullValue()));
    }

    @Test
    void csvExportStreamsUtf8HeaderAndRows() throws Exception {
        mockMvc.perform(get("/api/cars/export/csv"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("rovark_araclar.csv")))
                .andExpect(content().string(containsString("id,marka,model,donanim")))
                .andExpect(content().string(containsString("Toyota")));
    }

    @Test
    void marketStatusReturnsCountsAndSeedLog() throws Exception {
        mockMvc.perform(get("/api/market/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCars", greaterThanOrEqualTo(200)))
                .andExpect(jsonPath("$.totalBrands", greaterThanOrEqualTo(35)))
                .andExpect(jsonPath("$.recentSyncs.length()", greaterThan(0)));
    }

    @Test
    void accessInfoReturnsLocalAndRecommendedUrls() throws Exception {
        mockMvc.perform(get("/api/system/access-info"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.port", greaterThan(0)))
                .andExpect(jsonPath("$.localUrl", containsString("http://localhost:")))
                .andExpect(jsonPath("$.recommendedPhoneUrl", notNullValue()));
    }
}
