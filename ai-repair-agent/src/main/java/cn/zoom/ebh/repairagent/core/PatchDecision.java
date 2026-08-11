package cn.zoom.ebh.repairagent.core;

import java.util.List;

public record PatchDecision(boolean allowed, List<String> files, List<String> notes) {
}
