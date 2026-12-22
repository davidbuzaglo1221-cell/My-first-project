/** Personal reminders go out at their time; a sender that was down catches up to 90 minutes late, never later. */
export const reminderDue = (at, now, sent) => !sent && at <= now && at >= now - 90 * 60000
/** The daily message: from the chosen hour until three hours after it, once a day. */
export const dailyDue = (hour, now, sentDay) => now.hour >= hour && now.hour < hour + 3 && sentDay !== now.day

/** Anyone can write to the relay: only a public https address of a push service is accepted, never an IP or a local name. */
export function isPushEndpoint(ep) {
  try {
    const u = new URL(ep)
    return u.protocol === 'https:' && !u.port && /\.[a-z]{2,}$/.test(u.hostname)
  } catch { return false }
}
