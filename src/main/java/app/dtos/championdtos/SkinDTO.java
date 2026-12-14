package app.dtos.championdtos;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SkinDTO(String id, Integer num, String name, Integer parentSkin) {}
