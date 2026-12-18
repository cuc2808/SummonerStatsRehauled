package app.dtos.matchdtos;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Older clients may send the whole preview; only these two fields identify a match. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record MatchRequestDTO(String matchId, String region) {}
