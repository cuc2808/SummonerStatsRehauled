const regions = [
  { label: "NA", value: "NA1" },
  { label: "ME", value: "ME1" },
  { label: "EUW", value: "EUW1" },
  { label: "EUNE", value: "EUN1" },
  { label: "OCE", value: "OC1" },
  { label: "KR", value: "KR" },
  { label: "JP", value: "JP1" },
  { label: "BR", value: "BR1" },
  { label: "LAS", value: "LA2" },
  { label: "LAN", value: "LA1" },
  { label: "RU", value: "RU" },
  { label: "TR", value: "TR1" },
  { label: "SEA", value: "SG2" },
  { label: "TW", value: "TW2" },
  { label: "VN", value: "VN2" },
];

export default function RegionOptions({ extraRegion }) {
  const options =
    extraRegion && !regions.some(({ value }) => value === extraRegion)
      ? [{ label: extraRegion, value: extraRegion }, ...regions]
      : regions;
  return options.map(({ label, value }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}
