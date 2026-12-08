const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function clinicNow(now = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(now)
    .filter(part => part.type !== 'literal')
    .map(part => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function isSlotElapsed(date, timeSlot, now = new Date()) {
  if (!date || !timeSlot) return false;
  const current = clinicNow(now);
  if (date !== current.date) return date < current.date;
  const [hour, minute] = timeSlot.split(':').map(Number);
  return hour * 60 + minute <= current.minutes;
}
