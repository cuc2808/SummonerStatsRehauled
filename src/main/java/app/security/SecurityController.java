package app.security;

import app.daos.UserDAO;
import app.dtos.UserDTO;
import app.entities.User;
import app.exceptions.ApiException;
import app.exceptions.TokenCreationException;
import app.exceptions.TokenVerificationException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.Context;
import io.javalin.http.HttpStatus;

import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

public class SecurityController implements ISecurityController {
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final ITokenSecurity tokenSecurity = new TokenSecurity();
    private final UserDAO userDAO;
    private final String issuer;
    private final int expireTimeInMillis;
    private final String secretKey;

    public SecurityController(UserDAO userDAO, String issuer, int expireTimeInMillis, String secretKey) {
        this.userDAO = userDAO;
        this.issuer = issuer;
        this.expireTimeInMillis = expireTimeInMillis;
        this.secretKey = secretKey;
    }

    @Override
    public void login(Context ctx) {
        UserDTO credentials = readCredentials(ctx);
        User user = userDAO.getVerifiedUser(credentials.getUsername(), credentials.getPassword());
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, SecurityMessages.UNAUTHORIZED_LOGIN);
        }
        respondWithToken(ctx, user);
    }

    @Override
    public void register(Context ctx) {
        UserDTO credentials = readCredentials(ctx);
        User user = userDAO.createUser(credentials.getUsername(), credentials.getPassword());
        respondWithToken(ctx, user);
    }

    @Override
    public void authenticate(Context ctx) {
        if (isOpenEndpoint(ctx)) {
            return;
        }
        ctx.attribute("user", verifyToken(getToken(ctx)));
    }

    @Override
    public void authorize(Context ctx) {
        if (isOpenEndpoint(ctx)) {
            return;
        }
        UserDTO user = ctx.attribute("user");
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, SecurityMessages.NO_USER_FROM_TOKEN);
        }
        Set<String> allowedRoles = ctx.routeRoles().stream()
                .map(role -> role.toString().toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());
        boolean hasAccess = user.getRoles().stream()
                .anyMatch(role -> allowedRoles.contains(role.toUpperCase(Locale.ROOT)));
        if (!hasAccess) {
            throw new ApiException(HttpStatus.FORBIDDEN, SecurityMessages.FORBIDDEN_ROLE + allowedRoles);
        }
    }

    public void verify(Context ctx) {
        ctx.status(HttpStatus.OK).json(verifyToken(getToken(ctx)));
    }

    public void refresh(Context ctx) {
        String cookie = ctx.cookie("summonerstats_session");
        if (cookie == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Please log in.");
        try {
            UserDTO session = tokenSecurity.verifyToken(cookie, secretKey, issuer + "/session");
            User user = userDAO.findForSession(session.getUsername());
            if (user == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Please log in.");
            respondWithToken(ctx, user);
        } catch (TokenVerificationException e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Your session has expired. Please log in.");
        }
    }

    public void logout(Context ctx) {
        ctx.header("Set-Cookie", sessionCookie("", 0));
        ctx.status(HttpStatus.NO_CONTENT);
    }

    private String sessionCookie(String value, int age) {
        return "summonerstats_session=" + value + "; Path=/api/auth; HttpOnly; SameSite=Strict; Max-Age=" + age
                + ("true".equalsIgnoreCase(System.getenv("DEPLOYED")) ? "; Secure" : "");
    }

    private User currentAdmin(Context ctx) {
        UserDTO claimed = ctx.attribute("user");
        User current = claimed == null ? null : userDAO.findForSession(claimed.getUsername());
        if (current == null || current.getRolesAsStrings().stream().noneMatch(role -> role.equalsIgnoreCase("ADMIN")))
            throw new ApiException(HttpStatus.FORBIDDEN, "Administrator access is required.");
        ctx.header("Cache-Control", "no-store");
        return current;
    }

    public void adminSession(Context ctx) {
        User current = currentAdmin(ctx);
        ctx.json(Map.of("username", current.getUsername(), "roles", current.getRolesAsStrings()));
    }

    public record DeleteUserRequest(String username) {}
    public void deleteUser(Context ctx) {
        User current = currentAdmin(ctx);
        long id = ctx.pathParamAsClass("id", Long.class).get();
        if (id <= 0) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid user ID.");
        DeleteUserRequest request = ctx.bodyAsClass(DeleteUserRequest.class);
        if (request == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Username confirmation is required.");
        userDAO.deleteUser(current.getUsername(), id, request.username());
        ctx.status(HttpStatus.NO_CONTENT);
    }

    public void listUsers(Context ctx) {
        currentAdmin(ctx);
        int offset = ctx.queryParamAsClass("offset", Integer.class).getOrDefault(0);
        int limit = ctx.queryParamAsClass("limit", Integer.class).getOrDefault(25);
        if (offset < 0 || offset > 100000 || limit < 1 || limit > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid user pagination.");
        ctx.header("Cache-Control", "no-store");
        ctx.json(userDAO.listUsers(offset, limit));
    }

    private boolean isOpenEndpoint(Context ctx) {
        return ctx.method().toString().equals("OPTIONS")
                || ctx.routeRoles().isEmpty()
                || ctx.routeRoles().stream().anyMatch(role -> role.toString().equalsIgnoreCase("ANYONE"));
    }

    private String getToken(Context ctx) {
        String header = ctx.header("Authorization");
        String[] parts = header == null ? new String[0] : header.strip().split("\\s+");
        if (parts.length != 2 || !parts[0].equalsIgnoreCase("Bearer") || parts[1].isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, SecurityMessages.MALFORMED_HEADER);
        }
        return parts[1];
    }

    private UserDTO verifyToken(String token) {
        try {
            return tokenSecurity.verifyToken(token, secretKey, issuer);
        } catch (TokenVerificationException e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, SecurityMessages.INVALID_TOKEN);
        }
    }

    private UserDTO readCredentials(Context ctx) {
        UserDTO credentials;
        try {
            credentials = objectMapper.readValue(ctx.body(), UserDTO.class);
        } catch (JsonProcessingException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, SecurityMessages.INVALID_CREDENTIALS);
        }
        if (credentials == null || credentials.getUsername() == null || credentials.getUsername().isBlank()
                || credentials.getPassword() == null || credentials.getPassword().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, SecurityMessages.INVALID_CREDENTIALS);
        }
        return credentials;
    }

    private void respondWithToken(Context ctx, User user) {
        UserDTO userDTO = new UserDTO(user.getUsername(), user.getRolesAsStrings());
        try {
            String token = tokenSecurity.createToken(userDTO, issuer, expireTimeInMillis, secretKey);
            String session = tokenSecurity.createToken(userDTO, issuer + "/session", 14 * 24 * 60 * 60 * 1000, secretKey);
            ctx.header("Set-Cookie", sessionCookie(session, 14 * 24 * 60 * 60));
            ctx.header("Cache-Control", "no-store");
            ctx.status(HttpStatus.OK).json(Map.of("token", token, "username", user.getUsername(), "roles", user.getRolesAsStrings()));
        } catch (TokenCreationException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not create token.");
        }
    }
}
