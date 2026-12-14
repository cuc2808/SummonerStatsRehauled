package app.mappers;

import app.dtos.championdtos.ChampionDTO;
import app.entities.Champion;

public class ChampionMapper {
    public Champion toEntity(ChampionDTO dto) {
        Champion champion = new Champion(
                dto.getId(),
                dto.getKey(),
                dto.getName(),
                dto.getTitle()
        );
        champion.setDetailsJson(dto.getDetails() == null ? null : dto.getDetails().toString());
        return champion;
    }
}
