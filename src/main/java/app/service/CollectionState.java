package app.service;

import java.util.*;

/** Durable checkpoint. Contains no credentials. */
public class CollectionState {
    public long turn;
    public String scope;
    public Map<String,Integer> offsets = new HashMap<>();
    public Map<String,Integer> pages = new HashMap<>();
    public Map<String,Integer> participantOffsets = new HashMap<>();
    public Seed seed;
    public List<String> pending = new ArrayList<>();
    public boolean idsLoaded;
    public long cooldownUntil;
    public String status = "ready";
    public long archived;
    public record Seed(String platform, String puuid, String source, String tier, String division, long observedAt) {}
}
