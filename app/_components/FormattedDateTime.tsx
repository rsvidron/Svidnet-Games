"use client";

import { useEffect, useState } from "react";

type Props = {
  iso: string;
  dateStyle?: Intl.DateTimeFormatOptions["dateStyle"];
  timeStyle?: Intl.DateTimeFormatOptions["timeStyle"];
  month?: Intl.DateTimeFormatOptions["month"];
  day?: Intl.DateTimeFormatOptions["day"];
  hour?: Intl.DateTimeFormatOptions["hour"];
  minute?: Intl.DateTimeFormatOptions["minute"];
};

/**
 * Renders an ISO timestamp in the viewer's local timezone. Server-rendered
 * toLocaleString() uses the server's TZ (UTC on Railway), which turns a
 * 7 PM pick into "12:00 AM" for anyone not in UTC. Doing it in a client
 * effect fixes that.
 */
export default function FormattedDateTime({
  iso,
  dateStyle,
  timeStyle,
  month,
  day,
  hour,
  minute,
}: Props) {
  const [formatted, setFormatted] = useState<string>("");

  useEffect(() => {
    const options: Intl.DateTimeFormatOptions = {};
    if (dateStyle) options.dateStyle = dateStyle;
    if (timeStyle) options.timeStyle = timeStyle;
    if (month) options.month = month;
    if (day) options.day = day;
    if (hour) options.hour = hour;
    if (minute) options.minute = minute;
    setFormatted(new Date(iso).toLocaleString(undefined, options));
  }, [iso, dateStyle, timeStyle, month, day, hour, minute]);

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatted}
    </time>
  );
}
