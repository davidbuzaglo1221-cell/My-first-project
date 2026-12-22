/** Personal reminders go out at their time; a sender that was down catches up to 90 minutes late, never later. */
export const reminderDue = (at, now, sent) => !sent && at <= now && at >= now - 90 * 60000
/** The daily message: from the chosen hour until three hours after it, once a day. */
export const dailyDue = (hour, now, sentDay) => now.hour >= hour && now.hour < hour + 3 && sentDay !== now.day
/** The relay turns a message over 4 KB (a long reminder list) into a file: read it from there. */
export async function messageText(m, get = fetch) {
  const url = m.attachment?.url
  if (!url) return m.message
  if (!url.startsWith('https://ntfy.sh/file/') || m.attachment.size > 200_000) throw new Error('unexpected attachment')
  return (await get(url)).text()
}
