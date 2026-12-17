package app.entities;

import jakarta.persistence.*;
import lombok.*;
import org.mindrot.jbcrypt.BCrypt;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Getter
@Setter
@ToString
@NoArgsConstructor
@Table(name = "users")
public class User implements IUser {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;

    private String username;
    private String password;

    @ToString.Exclude
    @ManyToMany
    private Set<Role> roles = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "user_tracked_accounts", joinColumns = @JoinColumn(name = "user_id"))
    @OrderColumn(name = "account_order")
    private List<TrackedAccount> trackedAccounts = new ArrayList<>();
    private String mainAccountPuuid = null;
    private String selectedSplashSkinId;
    private String mainAccountSplashSkinId;
    private String profilePicId;
    private String displayName;

    public User(String username, String password) {
        this.username = username;
        this.password = BCrypt.hashpw(password, BCrypt.gensalt());
    }

    @Override
    public Set<String> getRolesAsStrings() {
        return roles.stream()
                .map(Role::getRole)
                .collect(Collectors.toSet());
    }

    public boolean verifyPassword(String pw) {
        return BCrypt.checkpw(pw, this.password);
    }

    @Override
    public void addRole(Role role) {
        roles.add(role);
    }

    @Override
    public void removeRole(String role) {
        roles.removeIf(r -> r.getRole().equals(role));
    }

    @Override
    public List<TrackedAccount> trackAccount(TrackedAccount account) {
        if (trackedAccounts.stream().noneMatch(existing -> existing.matches(account))) trackedAccounts.add(account);
        return trackedAccounts;
    }

    @Override
    public List<TrackedAccount> stopTrackingAccount(TrackedAccount account) {
        trackedAccounts.removeIf(existing -> existing.matches(account));
        return trackedAccounts;
    }

    @Override
    public String setMainAccount(String puuid) {
        mainAccountPuuid = puuid;
        return mainAccountPuuid;
    }

    @Override
    public String removeMainAccount(String puuid) {
        mainAccountPuuid = null;
        return null;
    }
}
