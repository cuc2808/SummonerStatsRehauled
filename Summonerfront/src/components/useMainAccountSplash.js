import { useEffect, useState } from "react";
import { getMainAccountSplash, setMainAccountSplash } from "../services/ProfileApi";

export default function useMainAccountSplash(token) {
    const [result, setResult] = useState(null);
    const current = result?.token === token ? result : null;

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();
        getMainAccountSplash(token, controller.signal)
            .then(({ skin }) => {
                if (!controller.signal.aborted) setResult({ token, skin, error: "" });
            })
            .catch((err) => {
                if (!controller.signal.aborted) setResult({ token, skin: null, error: err.message });
            });
        return () => controller.abort();
    }, [token]);

    async function saveSplash(skinId) {
        const { skin } = await setMainAccountSplash(token, skinId);
        setResult({ token, skin, error: "" });
    }

    return {
        splash: current?.skin ?? null,
        loading: Boolean(token && !current),
        error: current?.error || "",
        saveSplash,
    };
}
