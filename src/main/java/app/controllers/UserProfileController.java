package app.controllers;

import app.daos.UserProfileDAO;
import app.dtos.UserDTO;
import app.dtos.accountdtos.AccountSearchDTO;
import app.entities.TrackedAccount;
import java.util.Locale;
import java.util.Set;
import app.exceptions.ApiException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.Context;
import io.javalin.http.HttpStatus;

public class UserProfileController {
    private final UserProfileDAO dao;
    private final ObjectMapper mapper = new ObjectMapper();
    public UserProfileController(UserProfileDAO dao) { this.dao = dao; }
    private static final Set<String> REGIONS = Set.of("br1", "eun1", "euw1", "jp1", "kr", "la1", "la2", "na1",
            "oc1", "tr1", "ru", "ph2", "sg2", "th2", "tw2", "vn2", "me1");
    public record ProfilePicture(String profilePicId) {}
    public record ProfileUpdate(String displayName, String profilePicId) {}
    public record MainAccountSelection(String puuid) {}

    public void get(Context ctx) { ctx.json(dao.get(username(ctx))); }
    public void update(Context ctx) {
        var body = read(ctx, ProfileUpdate.class);
        String displayName = required(body == null ? null : body.displayName(), "displayName");
        if (displayName.length() > 32) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "displayName must be at most 32 characters.");
        }
        String id = body.profilePicId();
        if (id != null && !id.matches("[0-9]{1,10}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "profilePicId must be a numeric Riot profile icon ID.");
        }
        ctx.json(dao.updateProfile(username(ctx), displayName, id));
    }
    public void getTrackedAccounts(Context ctx) { ctx.json(dao.get(username(ctx)).trackedAccounts()); }
    public void setMainAccount(Context ctx) {
        var body = read(ctx, MainAccountSelection.class);
        ctx.json(dao.setMainAccount(username(ctx), required(body == null ? null : body.puuid(), "puuid")));
    }
    public void clearMainAccount(Context ctx) { ctx.json(dao.clearMainAccount(username(ctx))); }
    public void track(Context ctx) {
        var body = read(ctx, AccountSearchDTO.class);
        ctx.json(dao.track(username(ctx), account(body)).trackedAccounts());
    }
    public void untrack(Context ctx) {
        var body = new AccountSearchDTO(ctx.queryParam("gameName"), ctx.queryParam("tagLine"), ctx.queryParam("region"));
        ctx.json(dao.untrack(username(ctx), account(body)).trackedAccounts());
    }
    public void getProfilePic(Context ctx) {
        ctx.json(new ProfilePicture(dao.get(username(ctx)).profilePicId()));
    }
    public void setProfilePic(Context ctx) {
        var body = read(ctx, ProfilePicture.class);
        String id = required(body == null ? null : body.profilePicId(), "profilePicId");
        if (!id.matches("[0-9]{1,10}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "profilePicId must be a numeric Riot profile icon ID.");
        }
        ctx.json(new ProfilePicture(dao.setProfilePic(username(ctx), id).profilePicId()));
    }
    public void clearProfilePic(Context ctx) {
        ctx.json(new ProfilePicture(dao.setProfilePic(username(ctx), null).profilePicId()));
    }

    private <T> T read(Context ctx, Class<T> type) {
        try { return mapper.readValue(ctx.body(), type); }
        catch (JsonProcessingException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body must be a valid JSON object.");
        }
    }
    private String required(String value, String field) {
        if (value == null || value.isBlank() || value.strip().length() > 255) {
            throw new ApiException(HttpStatus.BAD_REQUEST, field + " is required and must be at most 255 characters.");
        }
        return value.strip();
    }
    private TrackedAccount account(AccountSearchDTO body) {
        String gameName = required(body == null ? null : body.gameName(), "gameName");
        String tagLine = required(body == null ? null : body.tagLine(), "tagLine");
        String region = required(body == null ? null : body.region(), "region").toLowerCase(Locale.ROOT);
        if (!REGIONS.contains(region)) throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported region.");
        return new TrackedAccount(gameName, tagLine, region);
    }
    private String username(Context ctx) {
        UserDTO user = ctx.attribute("user");
        if (user == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        return user.getUsername();
    }
}
