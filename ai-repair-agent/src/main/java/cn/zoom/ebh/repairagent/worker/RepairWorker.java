package cn.zoom.ebh.repairagent.worker;

public interface RepairWorker {

    String id();

    boolean available();

    RepairWorkerResult execute(RepairWorkerRequest request);
}
