package app.dtos.championdtos;

import java.util.List;

/** Values are the base values from Data Dragon, in ability-rank order. */
public record ChampionAbilityDTO(
        String slot,
        String id,
        String name,
        String description,
        String tooltip,
        Image image,
        Integer maxRank,
        List<Double> cooldown,
        List<Double> cost,
        List<Double> range,
        String resource
) {
    public record Image(String full, String group) {}
}
