package app.controllers;

import io.javalin.http.HttpStatus;
import app.client.DataDragonClient;
import app.daos.ChampionSkinDAO;
import app.entities.ChampionSkin;
import app.dtos.championdtos.SkinDTO;
import app.exceptions.ApiException;
import app.exceptions.RiotApiException;
import app.config.HibernateConfig;
import app.daos.ChampionDAO;
import app.dtos.championdtos.ChampionDTO;
import app.entities.Champion;
import app.mappers.ChampionMapper;
import io.javalin.http.Context;
import jakarta.persistence.EntityManagerFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.Set;
import java.util.ArrayList;
import java.util.HashSet;

public class ChampionController {
    private static final Logger logger = LoggerFactory.getLogger(ChampionController.class);
    private final DataDragonClient dataDragon;
    private final ChampionMapper championMapper = new ChampionMapper();
    private final ChampionDAO championDAO;
    private final ChampionSkinDAO skinDAO;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ChampionController() {
        this(HibernateConfig.getEntityManagerFactory(), new DataDragonClient());
    }

    public ChampionController(EntityManagerFactory emf, DataDragonClient dataDragon) {
        this.dataDragon = dataDragon;
        this.championDAO = new ChampionDAO(emf);
        this.skinDAO = new ChampionSkinDAO(emf);
    }


    public void getChampions(Context ctx) {
        ctx.status(HttpStatus.OK).json(championDAO.get());
    }

    public void getSkins(Context ctx) {
        String championId = ctx.pathParam("id");
        if (championDAO.getByID(championId) == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Champion not found.");
        }
        ctx.json(skinDAO.getByChampionId(championId));
    }

    public void getChampion(Context ctx) throws JsonProcessingException {
        Champion champion = championDAO.getByID(ctx.pathParam("id"));
        if (champion == null) throw new ApiException(HttpStatus.NOT_FOUND, "Champion not found.");
        ObjectNode details = champion.getDetailsJson() == null
                ? objectMapper.createObjectNode()
                : (ObjectNode) objectMapper.readTree(champion.getDetailsJson());
        details.put("id", champion.getId());
        details.put("key", champion.getKey());
        details.put("name", champion.getName());
        details.put("title", champion.getTitle());
        details.set("skins", objectMapper.valueToTree(skinDAO.getByChampionId(champion.getId())));
        ctx.json(details);
    }

    public void updateChampions (Context ctx) {
        ctx.status(HttpStatus.OK).json(updateChampions());
    }

    public Set<Champion> updateChampions() {
        String version = dataDragon.getLatestVersion();
        List<String> championIds = dataDragon.getChampionIds(version);
        List<Champion> catalog = new ArrayList<>();
        List<ChampionSkin> skins = new ArrayList<>();
        Set<String> skinIds = new HashSet<>();

        for (String championId : championIds) {
            ChampionDTO dto = dataDragon.getChampion(version, championId);
            if (dto == null || !championId.equals(dto.getId()) || dto.getName() == null
                    || dto.getSkins() == null || dto.getSkins().isEmpty()) {
                throw invalidCatalog();
            }
            catalog.add(championMapper.toEntity(dto));
            int skinsBefore = skins.size();
            for (SkinDTO skin : dto.getSkins()) {
                if (skin == null) throw invalidCatalog();
                if (skin.parentSkin() != null) continue;
                if (skin.id() == null || skin.id().isBlank() || skin.num() == null || skin.num() < 0
                        || skin.name() == null || skin.name().isBlank() || !skinIds.add(skin.id())) {
                    throw invalidCatalog();
                }
                String name = "default".equals(skin.name()) ? dto.getName() : skin.name();
                skins.add(new ChampionSkin(skin.id(), championId, name, skin.num()));
            }
            if (skins.size() == skinsBefore) throw invalidCatalog();
        }
        if (catalog.isEmpty() || skins.isEmpty()) throw invalidCatalog();
        skinDAO.replaceCatalog(catalog, skins);

        Set<Champion> champions = championDAO.get();

        logger.info("Champions and splash art catalog updated to Data Dragon {}", version);
        return champions;
    }

    private RiotApiException invalidCatalog() {
        return new RiotApiException(HttpStatus.BAD_GATEWAY, "Data Dragon returned an invalid skin catalog.");
    }
}
