package app.dtos.championdtos;

import java.util.List;

public record ChampionAbilitiesDTO(String championId, List<ChampionAbilityDTO> abilities) {}
