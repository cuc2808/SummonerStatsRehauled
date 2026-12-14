package app.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Column;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.*;

@Entity
@Getter
@Setter
@ToString
@NoArgsConstructor
@AllArgsConstructor
public class Champion {
    @Id
    private String id;

    private int key;
    private String name;
    private String title;

    @JsonIgnore
    @Column(columnDefinition = "text")
    private String detailsJson;

    public Champion(String id, int key, String name, String title) {
        this.id = id;
        this.key = key;
        this.name = name;
        this.title = title;
    }
}
