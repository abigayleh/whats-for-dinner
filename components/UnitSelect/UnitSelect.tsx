import type { UseFormRegisterReturn } from 'react-hook-form';

interface UnitSelectProps {
  registration: UseFormRegisterReturn;
  defaultValue?: string;
  className?: string;
}

const UNITS = ['cups', 'tablespoons', 'teaspoons', 'grams', 'ml', 'liters', 'oz', 'lbs', 'whole'];

export default function UnitSelect({ registration, defaultValue, className }: UnitSelectProps) {
  return (
    <select defaultValue={defaultValue} className={className} {...registration}>
      {UNITS.map((unit) => (
        <option key={unit} value={unit}>{unit}</option>
      ))}
    </select>
  );
}
