package app.dtos;

import app.entities.User;
import app.entities.TrackedAccount;
import app.entities.account.AccountIdentity;
import java.util.List;

public record UserProfileDTO(String username, String displayName, List<TrackedAccount> trackedAccounts, String profilePicId,
                             String mainAccountPuuid, String selectedSplashSkinId, String mainAccountSplashSkinId, MainAccount mainAccount) {
    public record MainAccount(String gameName, String tagLine, String region) {}

    public static UserProfileDTO from(User user, AccountIdentity mainAccount) {
        return new UserProfileDTO(user.getUsername(), user.getDisplayName(), List.copyOf(user.getTrackedAccounts()),
                user.getProfilePicId(), user.getMainAccountPuuid(), user.getSelectedSplashSkinId(), user.getMainAccountSplashSkinId(),
                mainAccount == null ? null : new MainAccount(mainAccount.getGameName(), mainAccount.getTagLine(), mainAccount.getRegion()));
    }
}
