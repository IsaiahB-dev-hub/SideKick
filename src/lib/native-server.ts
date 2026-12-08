import "server-only";
import { headers } from "next/headers";
import { isNativeAppUA } from "@/lib/native";

/** Is this request coming from inside the SideKick iPhone app? */
export async function isNativeApp(): Promise<boolean> {
  return isNativeAppUA((await headers()).get("user-agent"));
}
