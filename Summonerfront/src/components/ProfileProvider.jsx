import { useEffect, useState } from "react";
import { getUserProfile, updateUserProfile, setMainAccount, trackAccount } from "../services/ProfileApi";
import { ProfileContext } from "./ProfileContext";

export default function ProfileProvider({ children }) {
    const [user] = useState(() => JSON.parse(localStorage.getItem("user") || "null"));
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(Boolean(user?.token));
    const [error, setError] = useState("");

    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        getUserProfile(user.token, controller.signal)
            .then(setProfile)
            .catch((err) => {
                if (err.name !== "AbortError") setError(err.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [user]);

    async function saveProfile(displayName, profilePicId) {
        const saved = await updateUserProfile(user.token, displayName, profilePicId);
        setProfile(saved);
        setError("");
    }

    async function saveMainAccount(puuid) {
        const saved = await setMainAccount(user.token, puuid);
        setProfile(saved);
    }

    async function saveTrackedAccount(account) {
        const trackedAccounts = await trackAccount(user.token, account);
        setProfile((current) => ({ ...current, trackedAccounts }));
    }

    return (
        <ProfileContext.Provider value={{ user, profile, loading, error, saveProfile, saveMainAccount, saveTrackedAccount }}>
            {children}
        </ProfileContext.Provider>
    );
}
