import { useEffect, useState } from "react";
import { getUserProfile, updateUserProfile, setMainAccount, removeMainAccount, trackAccount, getSplashPreference, setSplashPreference } from "../services/ProfileApi";
import { ProfileContext } from "./ProfileContext";

export default function ProfileProvider({ children }) {
    const [user, setUser] = useState(() => {
        try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { localStorage.removeItem("user"); return null; }
    });
    useEffect(() => {
        let active = true;
        async function restore() {
            try {
                const response = await fetch("/api/auth/refresh", { method: "POST" });
                if (!response.ok) {
                    if (response.status === 401 && active) {
                        try {
                            const saved = JSON.parse(localStorage.getItem("user") || "null");
                            const expiration = saved?.token ? JSON.parse(atob(saved.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp : 0;
                            if (!expiration || expiration * 1000 <= Date.now()) {
                                localStorage.removeItem("user"); setUser(null);
                            }
                        } catch { localStorage.removeItem("user"); setUser(null); }
                    }
                    return;
                }
                const saved = await response.json();
                if (active && saved.token && saved.username) {
                    localStorage.setItem("user", JSON.stringify(saved)); setUser(saved);
                }
            } catch { /* Keep the current session during a temporary network outage. */ }
        }
        restore();
        const interval = setInterval(restore, 10 * 60 * 1000);
        return () => { active = false; clearInterval(interval); };
    }, []);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(Boolean(user?.token));
    const [error, setError] = useState("");
    const [splash, setSplash] = useState(null);
    const [splashLoading, setSplashLoading] = useState(Boolean(user?.token));
    const [splashError, setSplashError] = useState("");

    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        getUserProfile(user.token, controller.signal)
            .then(saved => { if (!controller.signal.aborted) { setProfile(saved); setError(""); } })
            .catch((err) => {
                if (err.name !== "AbortError") setError(err.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [user]);

    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        getSplashPreference(user.token, controller.signal)
            .then(({ skin }) => {
                if (!controller.signal.aborted) { setSplash(skin); setSplashError(""); }
            })
            .catch((err) => {
                if (!controller.signal.aborted) setSplashError(err.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setSplashLoading(false);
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

    async function clearMainAccount() {
        const saved = await removeMainAccount(user.token);
        setProfile(saved);
    }

    async function saveSplash(skinId) {
        const { skin } = await setSplashPreference(user.token, skinId);
        setSplash(skin);
        setProfile((current) => current && { ...current, selectedSplashSkinId: skin.id });
        setSplashError("");
    }

    return (
        <ProfileContext.Provider value={{ user, profile, loading, error, saveProfile, saveMainAccount, clearMainAccount, saveTrackedAccount, splash, splashLoading, splashError, saveSplash }}>
            {children}
        </ProfileContext.Provider>
    );
}
