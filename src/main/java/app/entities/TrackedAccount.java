package app.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.EqualsAndHashCode;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class TrackedAccount {
    @Column(nullable = false)
    private String gameName;
    @Column(nullable = false)
    private String tagLine;
    @Column(nullable = false)
    private String region;

    public boolean matches(TrackedAccount other) {
        return gameName.equalsIgnoreCase(other.gameName)
                && tagLine.equalsIgnoreCase(other.tagLine)
                && region.equalsIgnoreCase(other.region);
    }
}
