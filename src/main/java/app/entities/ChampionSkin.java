package app.entities;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ChampionSkin {
    @Id
    private String id;
    @Column(nullable = false)
    private String championId;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false)
    private int num;

    public String getSplashUrl() {
        return "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/" + championId + "_" + num + ".jpg";
    }
}
