package app.support;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.ObjectMapper;

public final class TimelineFixture {
    public static ObjectNode timeline(String id) {
        var json = new ObjectMapper();
        var root = json.createObjectNode();
        var metadata = root.putObject("metadata");
        metadata.put("matchId",id).put("dataVersion","2");
        var ids = metadata.putArray("participants");
        for (int p=1;p<=10;p++) ids.add("player-"+p);
        var info = root.putObject("info");
        info.put("frameInterval",60000).put("futureField","preserved");
        var frames = info.putArray("frames");
        for (int i=0;i<3;i++) {
            var frame = frames.addObject().put("timestamp",i*60000);
            var players = frame.putObject("participantFrames");
            for (int p=1;p<=10;p++)
                players.putObject(""+p).put("participantId",p).put("totalGold",500+i*100+(p==1?i*200:0)).put("xp",i*100+(p==1?i*50:0));
            var events = frame.putArray("events");
            if (i==1) {
                events.addObject().put("timestamp",10000).put("type","ITEM_PURCHASED").put("participantId",1).put("itemId",1001);
                events.addObject().put("timestamp",10000).put("type","ITEM_PURCHASED").put("participantId",1).put("itemId",1001);
                events.addObject().put("timestamp",11000).put("type","ITEM_UNDO").put("participantId",1).put("beforeId",1001).put("afterId",0);
                events.addObject().put("timestamp",20000).put("type","CHAMPION_KILL").put("killerId",0).put("victimId",1);
                events.addObject().put("timestamp",21000).put("type","SKILL_LEVEL_UP").put("participantId",1).put("skillSlot",1).put("levelUpType","NORMAL");
                events.addObject().put("timestamp",30000).put("type","CHAMPION_KILL").put("killerId",1).put("victimId",6);
            }
            if (i==2) events.addObject().put("timestamp",80000).put("type","ELITE_MONSTER_KILL").put("killerId",6).put("killerTeamId",200).put("monsterType","DRAGON");
        }
        return root;
    }
}
