"use client";

const SYMBOLS = ['°', '°F', '°C'];

interface StepSymbolsFooterProps {
  onInsert: (symbol: string) => void;
  className?: string;
  buttonClassName?: string;
}

export default function StepSymbolsFooter({ onInsert, className, buttonClassName }: StepSymbolsFooterProps) {
  return (
    <div className={className}>
      {SYMBOLS.map((symbol) => (
        <button
          key={symbol}
          type="button"
          className={buttonClassName}
          onClick={() => onInsert(symbol)}
          aria-label={`Insert ${symbol} symbol`}
        >
          {symbol}
        </button>
      ))}
    </div>
  );
}
