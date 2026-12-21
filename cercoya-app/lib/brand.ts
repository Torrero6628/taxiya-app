// Which services this deployment offers.
// TAXIYA is a taxi-only app: Spanish taxi drivers see VTC as a direct competitor,
// so VTC is hidden here. The VTC code stays in place and switches back on with
// NEXT_PUBLIC_ENABLE_VTC=1 (e.g. for a separate VTC-branded deployment later).
export const VTC_ENABLED = process.env.NEXT_PUBLIC_ENABLE_VTC === "1";

/** Server-side check, read at request time. */
export function vtcEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_VTC === "1";
}
