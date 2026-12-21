import { Link } from "react-router-dom";

export default function ComingSoon({ title, description }) {
  return (
    <section
      className="background-section"
      style={{ maxWidth: 720, margin: "3rem auto", padding: "2rem" }}
    >
      <p className="GoldText">COMING SOON</p>
      <h1>{title}</h1>
      <p>{description}</p>
      <p>
        This feature is under development. In the meantime, explore champions or look up a
        summoner.
      </p>
      <p>
        <Link to="/champions">Explore champions</Link> ·{" "}
        <Link to="/account-search">Search accounts</Link>
      </p>
    </section>
  );
}
