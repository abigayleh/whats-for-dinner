import { useEffect, useMemo, useState } from 'react';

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
  // Resolved after mount, not during render: "this week" differs between the build
  // machine and the visitor, and baking it into the prerendered HTML makes every
  // visit a hydration mismatch once the deploy is a day old.
  const [currentWeekStart, setCurrentWeekStart] = useState<Date | null>(null);

  useEffect(() => {
    setCurrentWeekStart(getStartOfWeek(new Date()));
  }, []);

  const weekDates = useMemo(
    () =>
      currentWeekStart
        ? Array.from({ length: DAYS_PER_WEEK }, (_value, index) => addDays(currentWeekStart, index))
        : [],
    [currentWeekStart]
  );

  const weekRangeLabel = useMemo(
    () => (weekDates.length ? formatRange(weekDates[0], weekDates[weekDates.length - 1]) : ''),
    [weekDates]
  );

  const canMoveBackward = currentWeekStart
    ? currentWeekStart > getStartOfWeek(new Date())
    : false;
  const canMoveForward = currentWeekStart
    ? addDays(currentWeekStart, DAYS_PER_WEEK) <= addMonths(new Date(), 1)
    : false;

  const handlePreviousWeek = () => {
    if (!canMoveBackward) return;
    setCurrentWeekStart((prev) => (prev ? addDays(prev, -DAYS_PER_WEEK) : prev));
  };

  const handleNextWeek = () => {
    if (!canMoveForward) return;
    setCurrentWeekStart((prev) => (prev ? addDays(prev, DAYS_PER_WEEK) : prev));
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
