package com.RA.RovArk.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI rovArkOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("RovArk Araç Karşılaştırma API")
                        .version("1.0.0")
                        .description("Araç katalog, çoklu filtreleme, yan yana teknik karşılaştırma ve dış veri senkronizasyon uç noktaları."));
    }
}
