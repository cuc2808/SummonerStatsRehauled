package app.service;

import app.entities.account.AccountEntries;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class RankedFivesTest {
    @Test void rankedFivesIsSeparateFromFlexAndIncludedInOverall() {
        var fives = new AccountEntries(); fives.setQueueType("RANKED_PREMADE_5x5"); fives.setWins(3); fives.setLosses(1);
        var flex = new AccountEntries(); flex.setQueueType("RANKED_FLEX_SR"); flex.setWins(1); flex.setLosses(3);
        var result = new AccountService().OverallStatisticsCalculator(new AccountEntries[]{fives, flex});
        assertEquals(75, result.ranked5Winrate()); assertEquals(25, result.flexWinrate()); assertEquals(50, result.overallWinrate());
    }
}
