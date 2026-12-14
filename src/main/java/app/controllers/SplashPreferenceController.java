package app.controllers;

import app.daos.SplashPreferenceDAO;
import app.dtos.UserDTO;
import app.entities.ChampionSkin;
import app.exceptions.ApiException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.Context;
import io.javalin.http.HttpStatus;

public class SplashPreferenceController {
    private final SplashPreferenceDAO dao;
    private final ObjectMapper mapper = new ObjectMapper();
    public SplashPreferenceController(SplashPreferenceDAO dao) { this.dao = dao; }

    public record Selection(String skinId) {}
    public record Preference(ChampionSkin skin) {}

    public void get(Context ctx) { ctx.json(new Preference(dao.get(username(ctx)))); }
    public void getMainAccountSplash(Context ctx) { ctx.json(new Preference(dao.getMainAccountSplash(username(ctx)))); }

    public void set(Context ctx) {
        ctx.json(new Preference(dao.set(username(ctx), readSkinId(ctx))));
    }

    public void setMainAccountSplash(Context ctx) {
        ctx.json(new Preference(dao.setMainAccountSplash(username(ctx), readSkinId(ctx))));
    }

    private String readSkinId(Context ctx) {
        Selection selection;
        try {
            selection = mapper.readValue(ctx.body(), Selection.class);
        } catch (JsonProcessingException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body must contain a valid skinId.");
        }
        if (selection == null || selection.skinId() == null || selection.skinId().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "skinId is required.");
        }
        return selection.skinId();
    }

    public void clear(Context ctx) { ctx.json(new Preference(dao.set(username(ctx), null))); }
    public void clearMainAccountSplash(Context ctx) { ctx.json(new Preference(dao.setMainAccountSplash(username(ctx), null))); }

    private String username(Context ctx) {
        UserDTO user = ctx.attribute("user");
        if (user == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        return user.getUsername();
    }
}
