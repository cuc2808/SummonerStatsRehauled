import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { findAccountApi } from "../services/ApiClient";

export default function AccountPage() {
    const { summonerName, summonerTag, summonerRegion } = useParams();
    const { pathname } = useLocation();
    const [account, setAccount] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        setAccount(null);
        setError("");

        async function loadAccount() {
            try {
                const response = await findAccountApi(
                    summonerName, summonerTag, summonerRegion, controller.signal
                );

                if (response.status === 404) {
                    throw new Error("Kontoen blev ikke fundet.");
                }
                if (!response.ok) {
                    throw new Error("Kunne ikke hente kontoen.");
                }

                const data = await response.json();
                if (!controller.signal.aborted) {
                    setAccount(data);
                    try {
                        localStorage.setItem("recentSearch", pathname);
                    } catch (error) {
                        if (!(error instanceof DOMException)) throw error;
                        console.error("Could not save recent search:", error);
                    }
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    setError(error.message);
                }
            }
        }

        loadAccount();
        return () => controller.abort();
    }, [summonerName, summonerTag, summonerRegion, pathname]);

    if (error) return <p>{error}</p>;
    if (!account) return <p>Henter konto...</p>;

    return (
        <div>
            <h1>
                {account.accountIdentity.gameName}#
                {account.accountIdentity.tagLine}
            </h1>
            <p>Region: {account.accountIdentity.region}</p>
            <p>Level: {account.accountState?.summonerLevel}</p>
            <img src={`https://ddragon.leagueoflegends.com/cdn/16.23.1/img/profileicon/${account.accountState.profileIconId}.png`} alt="Profile Icon" />
        </div>
    );
}