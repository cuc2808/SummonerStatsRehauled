package app.dtos.championdtos;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

@Getter
@Setter
@ToString
@NoArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class ChampionDTO {
    @JsonProperty("id")
    String id;
    @JsonProperty("key")
    int key;
    @JsonProperty("name")
    String name;
    @JsonProperty("title")
    String title;
    List<SkinDTO> skins;
    @JsonIgnore
    JsonNode details;
}
