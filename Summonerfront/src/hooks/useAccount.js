import { useEffect, useState } from "react";
import { findAccountApi } from "../api/accountApi.js";
import { accountApiError } from "../api/apiErrors.js";

export default function useAccount({
  summonerName,
  summonerTag,
  summonerRegion,
  expectedPuuid,
  recentSearchPath,
}) {
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await findAccountApi(
          summonerName,
          summonerTag,
          summonerRegion,
          controller.signal,
        );

        if (!response.ok) {
          throw await accountApiError(response);
        }

        const data = await response.json();
        if (expectedPuuid && data.accountIdentity?.puuid !== expectedPuuid) {
          throw new Error("The returned account does not match your main account.");
        }
        if (!controller.signal.aborted) {
          setAccount(data);
          if (recentSearchPath) {
            try {
              localStorage.setItem("recentSearch", recentSearchPath);
            } catch (error) {
              if (!(error instanceof DOMException)) throw error;
              console.error("Could not save recent search:", error);
            }
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message);
        }
      }
    }

    loadAccount();
    return () => controller.abort();
  }, [summonerName, summonerTag, summonerRegion, recentSearchPath, expectedPuuid]);

  return { account, setAccount, error };
}
