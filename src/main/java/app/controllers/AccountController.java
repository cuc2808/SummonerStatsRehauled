package app.controllers;

import io.javalin.http.HttpStatus;
import app.client.RiotApiClient;
import app.daos.AccountEntriesDAO;
import app.daos.AccountSnapshotDAO;
import app.daos.AccountIdentityDAO;
import app.daos.AccountStateDAO;
import app.daos.MatchPreviewDAO;
import app.dtos.accountdtos.*;
import app.dtos.matchdtos.MatchDTO;
import app.entities.MatchPreview;
import app.entities.account.AccountEntries;
import app.entities.account.AccountIdentity;
import app.entities.account.AccountState;
import app.mappers.AccountMapper;
import app.mappers.MatchMapper;
import app.service.AccountService;
import app.exceptions.ApiException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.Context;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class AccountController implements IAccountController {
    private static final Logger logger = LoggerFactory.getLogger(AccountController.class);
    private static final class Riot {
        private static final RiotApiClient CLIENT = new RiotApiClient();
    }
    private static final AccountMapper accountMapper = new AccountMapper();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final MatchMapper matchMapper = new MatchMapper();
    private MatchPreviewDAO matchPreviewDAO = new MatchPreviewDAO();
    private AccountIdentityDAO accountIdentityDAO = new AccountIdentityDAO();
    private AccountStateDAO accountStateDAO = new AccountStateDAO();
    private AccountEntriesDAO accountEntriesDAO = new AccountEntriesDAO();
    private final AccountSnapshotDAO accountSnapshotDAO = new AccountSnapshotDAO();
    private AccountService accountService = new AccountService();
    private static final Set<String> SUPPORTED_REGIONS = Set.of(
            "br1", "eun1", "euw1", "jp1", "kr", "la1", "la2", "na1",
            "oc1", "tr1", "ru", "ph2", "sg2", "th2", "tw2", "vn2", "me1");

    @Override
    public void addAccount(Context ctx, AccountSearchDTO searchDTO) {
        searchDTO = validateSearch(searchDTO);
        String gameName = searchDTO.gameName();
        String tagLine = searchDTO.tagLine();
        String region = searchDTO.region();

        AccountIdentityDTO identityDTO = Riot.CLIENT.getRiotAccountFromGameNameTaglineAndRegion(Riot.CLIENT.getContinentFromRegion(region), gameName, tagLine);
        identityDTO.setRegion(region);

        saveFetchedAccount(ctx, identityDTO);
    }

    private void saveFetchedAccount(Context ctx, AccountIdentityDTO identityDTO) {
        String region = identityDTO.getRegion();
        String puuid = identityDTO.getPuuid();
        // Verify the requested platform and fetch everything before changing the cached region.
        AccountStateDTO stateDTO = Riot.CLIENT.getAccountState(puuid, region);
        AccountEntriesDTO[] entriesDTOs = Riot.CLIENT.getAccountEntries(puuid, region);
        AccountIdentity identity = accountMapper.toEntity(identityDTO);
        AccountState state = accountMapper.toEntity(stateDTO);
        AccountEntries[] entries = accountMapper.toEntity(entriesDTOs);
        String continent = Riot.CLIENT.getContinentFromRegion(region);
        String[] matchIds = Riot.CLIENT.getMatchHistory(continent, puuid, "20");
        List<MatchDTO> matchHistory = Riot.CLIENT.getMatchHistoryInMatchDTOs(matchIds, continent);
        Set<MatchPreview> previews = new HashSet<>();
        for (MatchDTO match : matchHistory) {
            MatchPreview preview = matchMapper.toEntity(match, puuid);
            preview.setRegion(region);
            previews.add(preview);
        }

        accountSnapshotDAO.save(identity, state, entries, previews);
        AccountStatisticsDTO statistics = accountService.OverallStatisticsCalculator(entries);
        ctx.status(HttpStatus.OK).json(new AccountOverviewDTO(identity, entries, state, matchIds, previews, statistics));
        logger.info("DB - ACCOUNT SAVED: {}#{}, REGION {}", identity.getGameName(), identity.getTagLine(), region);
    }

    @Override
    public void findAccount(Context ctx) {
        AccountSearchDTO searchDTO = validateSearch(new AccountSearchDTO(
                ctx.queryParam("gameName"), ctx.queryParam("tagLine"), ctx.queryParam("region")));
        String region = searchDTO.region();
        String gameName = searchDTO.gameName();
        String tagLine = searchDTO.tagLine();

        AccountIdentity accountIdentity = accountIdentityDAO.getByGameNameTagLineAndRegion(gameName, tagLine, region);
        AccountState accountState;
        Set<AccountEntries> accountEntries;

        if(accountIdentity != null) {
            accountEntries = accountEntriesDAO.getByPuuid(accountIdentity.getPuuid());
            accountState = accountStateDAO.getByPuuid(accountIdentity.getPuuid());
            AccountEntries[] accountEntriesArray = accountEntries.toArray(AccountEntries[]::new);
            Set<MatchPreview> matchPreviewList = matchPreviewDAO.getByPuuid(accountIdentity.getPuuid());
            String[] matchIds = matchPreviewList.stream().map(MatchPreview::getMatchId).toArray(String[]::new);

            AccountStatisticsDTO accountStatisticsDTO = accountService.OverallStatisticsCalculator(accountEntriesArray);

            AccountOverviewDTO accountOverviewDTO = new AccountOverviewDTO(accountIdentity, accountEntriesArray, accountState, matchIds, matchPreviewList, accountStatisticsDTO);

            logger.info("DB - ACCOUNT FOUND : " + gameName + "#" + tagLine + ", REGION " + region);
            ctx.status(HttpStatus.OK).json(accountOverviewDTO);
        } else {
            addAccount(ctx, searchDTO);
        }
    }

    @Override
    public void updateAccount(Context ctx) {
        AccountPreviewDTO previewDTO;
        try {
            previewDTO = objectMapper.readValue(ctx.body(), AccountPreviewDTO.class);
        } catch (JsonProcessingException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body must be a valid JSON object.");
        }
        if (previewDTO == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body must be a valid JSON object.");
        }
        AccountSearchDTO searchDTO = validateSearch(new AccountSearchDTO(
                previewDTO.gameName(), previewDTO.tagLine(), previewDTO.region()));
        String gameName = searchDTO.gameName();
        String tagLine = searchDTO.tagLine();
        String region = searchDTO.region();

        AccountIdentityDTO identityDTO = Riot.CLIENT.getRiotAccountFromGameNameTaglineAndRegion(Riot.CLIENT.getContinentFromRegion(region), gameName, tagLine);
        identityDTO.setRegion(region);
        String puuid = identityDTO.getPuuid();

        AccountIdentity existingIdentity = accountIdentityDAO.getByPuuid(puuid);
        AccountState existingState = accountStateDAO.getByPuuid(puuid);
        if (existingIdentity == null || existingState == null) {
            throw new ApiException(HttpStatus.NOT_FOUND,
                    "Account has not been added yet. Find the account before updating it.");
        }

        saveFetchedAccount(ctx, identityDTO);
    }

    private AccountSearchDTO validateSearch(AccountSearchDTO search) {
        if (search == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Account search is required.");
        }
        String gameName = requireField(search.gameName(), "gameName");
        String tagLine = requireField(search.tagLine(), "tagLine");
        String region = requireField(search.region(), "region").toLowerCase(Locale.ROOT);
        if (!SUPPORTED_REGIONS.contains(region)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported region.");
        }
        return new AccountSearchDTO(gameName, tagLine, region);
    }

    private String requireField(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, field + " is required.");
        }
        return value.strip();
    }

    @Override
    public void trackAccount(Context ctx) {

    }

    @Override
    public void stopTrackingAccount(Context ctx) {

    }
}
