import { createContext } from "react";

export const ProfileContext = createContext(null);

export function profileIconUrl(id) {
    return `https://ddragon.leagueoflegends.com/cdn/16.23.1/img/profileicon/${id}.png`;
}
