package app.mappers;

import app.dtos.championdtos.ChampionAbilityDTO;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

/** Projects the persisted champion document; no network calls or duplicated ability storage. */
public class ChampionAbilityMapper {
    private static final List<String> SPELL_SLOTS = List.of("Q", "W", "E", "R");

    public List<ChampionAbilityDTO> fromDetails(JsonNode details) {
        if (details == null || !details.isObject() || !details.path("passive").isObject()
                || !details.path("spells").isArray() || details.path("spells").size() != 4) {
            throw invalidData();
        }
        List<ChampionAbilityDTO> abilities = new ArrayList<>();
        abilities.add(ability("PASSIVE", details.get("passive")));
        for (int index = 0; index < SPELL_SLOTS.size(); index++) {
            abilities.add(ability(SPELL_SLOTS.get(index), details.get("spells").get(index)));
        }
        return List.copyOf(abilities);
    }

    private ChampionAbilityDTO ability(String slot, JsonNode data) {
        boolean passive = slot.equals("PASSIVE");
        String group = requiredText(data.path("image"), "group");
        if (!group.equals(passive ? "passive" : "spell")) throw invalidData();
        return new ChampionAbilityDTO(
                slot,
                passive ? null : requiredText(data, "id"),
                requiredText(data, "name"),
                requiredText(data, "description"),
                optionalText(data, "tooltip"),
                new ChampionAbilityDTO.Image(requiredText(data.path("image"), "full"), group),
                data.path("maxrank").canConvertToInt() ? data.get("maxrank").asInt() : null,
                numbers(data, "cooldown"), numbers(data, "cost"), numbers(data, "range"),
                optionalText(data, "resource")
        );
    }

    private List<Double> numbers(JsonNode data, String field) {
        JsonNode values = data.path(field);
        if (values.isMissingNode() || values.isNull()) return List.of();
        if (!values.isArray()) throw invalidData();
        List<Double> result = new ArrayList<>();
        for (JsonNode value : values) {
            if (!value.isNumber()) throw invalidData();
            result.add(value.asDouble());
        }
        return List.copyOf(result);
    }

    private String requiredText(JsonNode data, String field) {
        String value = optionalText(data, field);
        if (value == null || value.isBlank()) throw invalidData();
        return value;
    }

    private String optionalText(JsonNode data, String field) {
        return data.path(field).isTextual() ? data.get(field).asText() : null;
    }

    private IllegalArgumentException invalidData() {
        return new IllegalArgumentException("Champion must have a passive and four valid spells.");
    }
}
