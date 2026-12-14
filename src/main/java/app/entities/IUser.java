package app.entities;

import java.util.List;
import java.util.Set;

public interface IUser {
    Set<String> getRolesAsStrings();
    boolean verifyPassword(String pw);
    void addRole(Role role);
    void removeRole(String role);
    List<TrackedAccount> trackAccount(TrackedAccount account);
    List<TrackedAccount> stopTrackingAccount(TrackedAccount account);
    String setMainAccount(String puuid);
    String removeMainAccount(String puuid);
}
