import { useMemo, useState } from 'react';

const DAYS_PER_WEEK = 7;

const getStartOfWeek = (date: Date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  return start;
};

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const addMonths = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + amount);
  return next;
};

const formatRange = (start: Date, end: Date) => {
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const yearFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric' });
  const startMonth = monthFmt.format(start);
  const endMonth = monthFmt.format(end);
  const startYear = yearFmt.format(start);
  const endYear = yearFmt.format(end);

  if (startMonth === endMonth && startYear === endYear) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}, ${startYear}`;
  }
  if (startYear === endYear) {
    return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}, ${startYear}`;
  }
  return `${startMonth} ${start.getDate()}, ${startYear} - ${endMonth} ${end.getDate()}, ${endYear}`;
};

export function useMealCalendar() {
  const [currentWeekStart, setCurrentWeekStart] = useState(() => getStartOfWeek(new Date()));

  const weekDates = useMemo(
    () => Array.from({ length: DAYS_PER_WEEK }, (_value, index) => addDays(currentWeekStart, index)),
    [currentWeekStart]
  );

  const weekRangeLabel = useMemo(
    () => formatRange(weekDates[0], weekDates[weekDates.length - 1]),
    [weekDates]
  );

  const todayWeekStart = getStartOfWeek(new Date());
  const maxForwardDate = addMonths(new Date(), 1);
  const canMoveBackward = currentWeekStart > todayWeekStart;
  const canMoveForward = addDays(currentWeekStart, DAYS_PER_WEEK) <= maxForwardDate;

  const handlePreviousWeek = () => {
    if (!canMoveBackward) return;
    setCurrentWeekStart((prev) => addDays(prev, -DAYS_PER_WEEK));
  };

  const handleNextWeek = () => {
    if (!canMoveForward) return;
    setCurrentWeekStart((prev) => addDays(prev, DAYS_PER_WEEK));
  };

  return {
    weekDates,
    weekRangeLabel,
    canMoveBackward,
    canMoveForward,
    handlePreviousWeek,
    handleNextWeek,
  };
}
