package app.tools;

import app.config.HibernateConfig;
import app.controllers.ChampionController;

/** Explicit maintenance command; runs only when invoked through Docker exec. */
public final class RefreshChampionCatalog {
    private RefreshChampionCatalog() {}

    public static void main(String[] args) {
        System.out.println("Loading champions, abilities and skins from Data Dragon...");
        try {
            int champions = new ChampionController().updateChampions().size();
            System.out.printf("Champion catalog ready: %d champions in the database.%n", champions);
        } finally {
            if (HibernateConfig.emf != null) HibernateConfig.emf.close();
        }
    }
}
