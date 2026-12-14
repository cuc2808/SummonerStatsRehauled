package app.dtos;

import app.entities.User;
import app.entities.TrackedAccount;
import java.util.List;

public record UserProfileDTO(String username, String displayName, List<TrackedAccount> trackedAccounts, String profilePicId,
                             String mainAccountPuuid, String selectedSplashSkinId) {
    public static UserProfileDTO from(User user) {
        return new UserProfileDTO(user.getUsername(), user.getDisplayName(), List.copyOf(user.getTrackedAccounts()),
                user.getProfilePicId(), user.getMainAccountPuuid(), user.getSelectedSplashSkinId());
    }
}
