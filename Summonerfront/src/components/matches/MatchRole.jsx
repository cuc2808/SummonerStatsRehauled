const names = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "Bot",
  UTILITY: "Support",
};
export default function MatchRole({ role }) {
  if (!names[role]) return <span>Role unavailable</span>;
  const path =
    role === "TOP"
      ? "M3 16V3h13v4H7v9Z"
      : role === "BOTTOM"
        ? "M4 13h9V4h4v13H4Z"
        : role === "MIDDLE"
          ? "m3 14 11-11 3 3L6 17Z"
          : role === "JUNGLE"
            ? "m4 3 5 7V2l4 8 3-5-2 9-4 4-5-5Z"
            : "M2 5h6l2 4 2-4h6l-4 5h-2v6h-4v-6H6Z";
  return (
    <span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        aria-hidden="true"
        style={{ verticalAlign: "middle", fill: "currentColor" }}
      >
        <path d={path} />
      </svg>{" "}
      {names[role]}
    </span>
  );
}
