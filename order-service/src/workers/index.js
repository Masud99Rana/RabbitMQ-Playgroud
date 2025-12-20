import { startDLQMonitor } from "./dlqMonitor.worker.js";
import { startDLQReprocessor } from "./dlqReprocessor.worker.js";

// just for testing purposes
async function startWorkers() {
  // Start original Outbox worker
  import("./outbox.worker.js");

  // Start DLQ monitor
  startDLQMonitor();

  // Start scheduled DLQ reprocessor
  startDLQReprocessor();
}

startWorkers();