export default function RankIconGetter(rank) {
    if (!rank) return `../assets/Ranked Emblems Latest/Rank=Unranked.png`;
    return `../assets/Ranked Emblems Latest/Rank=${rank}.png`;
}