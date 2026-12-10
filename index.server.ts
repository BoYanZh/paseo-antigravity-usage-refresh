import type { PluginServerContext } from "@getpaseo/plugin/server";
import { startAntigravityUsageRefresher } from "./server/refresher.js";

export default function contribute(_server: PluginServerContext) {
  return startAntigravityUsageRefresher();
}
