import { useEffect, useRef, useState } from "react";
import { accountKey } from "../utils/accountIdentity.js";
import { getPlayerStatistics } from "../api/statisticsApi.js";
import { loadAccountCollection } from "../api/overviewApi.js";

export default function useOverviewAccounts(descriptors, owner) {
  const signature = JSON.stringify([owner, descriptors]);
  const [snapshot, setSnapshot] = useState({ signature: "", entries: {} });
  const active = useRef(null);

  useEffect(() => {
    const [, accounts] = JSON.parse(signature);
    const scope = { controller: new AbortController(), refreshes: new Map(), signature };
    active.current = scope;
    loadAccountCollection(
      accounts,
      (key, result) => {
        setSnapshot((previous) =>
          scope.controller.signal.aborted
            ? previous
            : {
                signature,
                entries: {
                  ...(previous.signature === signature ? previous.entries : {}),
                  [key]: result,
                },
              },
        );
      },
      scope.controller.signal,
    );
    return () => {
      scope.controller.abort();
      scope.refreshes.forEach((controller) => controller.abort());
      if (active.current === scope) active.current = null;
    };
  }, [signature]);

  function updateAccount(account, details) {
    const scope = active.current;
    if (!scope || scope.signature !== signature || scope.controller.signal.aborted)
      return;
    const key = accountKey(account);
    scope.refreshes.get(key)?.abort();
    const request = new AbortController();
    scope.refreshes.set(key, request);
    const publish = (result) => {
      if (!request.signal.aborted && !scope.controller.signal.aborted) {
        setSnapshot((previous) =>
          previous.signature === signature
            ? {
                signature,
                entries: { ...previous.entries, [key]: { details, ...result } },
              }
            : previous,
        );
      }
    };
    publish({ statistics: null, statisticsLoading: true });
    getPlayerStatistics(details.accountIdentity.puuid, undefined, request.signal)
      .then(
        (statistics) => publish({ statistics, statisticsError: "" }),
        (error) => publish({ statistics: null, statisticsError: error.message }),
      )
      .finally(() => {
        if (scope.refreshes.get(key) === request) scope.refreshes.delete(key);
      });
  }

  return {
    entries: snapshot.signature === signature ? snapshot.entries : {},
    updateAccount,
  };
}
